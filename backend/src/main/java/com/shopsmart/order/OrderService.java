package com.shopsmart.order;

import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.common.BadRequestException;
import com.shopsmart.common.ConflictException;
import com.shopsmart.common.PageResponse;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.event.EventType;
import com.shopsmart.event.UserEvent;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.recommendation.RecommendationCacheEvictor;
import com.shopsmart.user.UserRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserEventRepository userEventRepository;
    private final UserRepository userRepository;
    private final EntityManager entityManager;
    private final RecommendationCacheEvictor cacheEvictor;

    @Transactional
    public OrderDetail placeOrder(Long userId, PlaceOrderRequest request) {
        // a) load the user's cart lines; ignore lines whose product is inactive; if no usable lines remain return 400 "Cart is empty"
        List<CartItem> allCartLines = cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(userId);
        List<CartItem> usableLines = allCartLines.stream()
                .filter(item -> item.getProduct() != null && item.getProduct().isActive())
                .sorted(Comparator.comparing(item -> item.getProduct().getId()))
                .toList();

        if (usableLines.isEmpty()) {
            throw new BadRequestException("Cart is empty");
        }

        // b, c, d) process products in ascending product-id order and lock them with PESSIMISTIC_WRITE
        record LineData(Product product, int quantity, BigDecimal unitPrice) {}
        List<LineData> processedLines = new ArrayList<>();
        BigDecimal totalAmount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        for (CartItem cartItem : usableLines) {
            Long productId = cartItem.getProduct().getId();
            Product lockedProduct = productRepository.findByIdForUpdate(productId)
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));
            entityManager.refresh(lockedProduct);

            if (!lockedProduct.isActive()) {
                throw new ConflictException("Insufficient stock for '" + lockedProduct.getName() + "' (available 0)");
            }

            int requestedQty = cartItem.getQuantity();
            if (requestedQty > lockedProduct.getStock()) {
                throw new ConflictException("Insufficient stock for '" + lockedProduct.getName() + "' (available " + lockedProduct.getStock() + ")");
            }

            // Decrement stock by quantity and increase purchase_count by quantity
            lockedProduct.setStock(lockedProduct.getStock() - requestedQty);
            lockedProduct.setPurchaseCount(lockedProduct.getPurchaseCount() + requestedQty);
            productRepository.save(lockedProduct);

            BigDecimal unitPrice = lockedProduct.getPrice().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(requestedQty)).setScale(2, RoundingMode.HALF_UP);
            totalAmount = totalAmount.add(lineTotal);

            processedLines.add(new LineData(lockedProduct, requestedQty, unitPrice));
        }

        // e) create the order (status PLACED) with order items whose unit_price is the product's current price,
        // and totalAmount = sum(unit_price x quantity) with scale 2
        PaymentMethod paymentMethod = PaymentMethod.valueOf(request.paymentMethod());
        Order order = Order.builder()
                .userId(userId)
                .user(userRepository.getReferenceById(userId))
                .status(OrderStatus.PLACED)
                .totalAmount(totalAmount)
                .paymentMethod(paymentMethod)
                .shippingName(request.shippingName().trim())
                .shippingPhone(request.shippingPhone().trim())
                .shippingAddress(request.shippingAddress().trim())
                .createdAt(Instant.now())
                .build();

        for (LineData ld : processedLines) {
            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .product(ld.product())
                    .quantity(ld.quantity())
                    .unitPrice(ld.unitPrice())
                    .build();
            order.getItems().add(orderItem);
        }

        Order savedOrder = orderRepository.save(order);

        // f) insert one PURCHASE UserEvent per order line for this user and product
        for (LineData ld : processedLines) {
            UserEvent purchaseEvent = UserEvent.builder()
                    .userId(userId)
                    .product(ld.product())
                    .eventType(EventType.PURCHASE)
                    .createdAt(Instant.now())
                    .build();
            userEventRepository.save(purchaseEvent);
        }

        // g) delete ALL of the user's cart lines (including the hidden inactive ones)
        cartItemRepository.deleteByUserId(userId);

        cacheEvictor.evictUser(userId);

        return toDetail(savedOrder);
    }

    public OrderDetail getOrder(Long userId, Long orderId) {
        Order order = orderRepository.findByIdAndUserId(orderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        return toDetail(order);
    }

    public PageResponse<OrderSummary> getOrders(Long userId, int page, int size) {
        validatePaging(page, size);

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        Page<Order> orderPage = orderRepository.findByUserId(userId, pageable);

        List<Long> orderIds = orderPage.getContent().stream().map(Order::getId).toList();
        Map<Long, Integer> itemCounts = getItemCountsForOrders(orderIds);

        List<OrderSummary> summaries = orderPage.getContent().stream()
                .map(o -> new OrderSummary(
                        o.getId(),
                        o.getStatus(),
                        o.getTotalAmount().setScale(2, RoundingMode.HALF_UP),
                        itemCounts.getOrDefault(o.getId(), 0),
                        o.getCreatedAt()
                ))
                .toList();

        Page<OrderSummary> summaryPage = new PageImpl<>(summaries, pageable, orderPage.getTotalElements());
        return PageResponse.from(summaryPage);
    }

    @Transactional
    public OrderDetail cancelOrder(Long userId, Long orderId) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        entityManager.refresh(order);

        if (!order.getUserId().equals(userId)) {
            throw new ResourceNotFoundException("Order not found with id: " + orderId);
        }

        if (order.getStatus() != OrderStatus.PLACED) {
            throw new ConflictException("Order can no longer be cancelled");
        }

        executeCancellation(order);
        return toDetail(order);
    }

    public PageResponse<AdminOrderSummary> getAdminOrders(String status, int page, int size) {
        validatePaging(page, size);

        OrderStatus orderStatus = null;
        if (status != null && !status.isBlank()) {
            try {
                orderStatus = OrderStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("Invalid status: " + status);
            }
        }

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        Page<Order> orderPage = (orderStatus != null)
                ? orderRepository.findByStatus(orderStatus, pageable)
                : orderRepository.findAllWithUser(pageable);

        List<Long> orderIds = orderPage.getContent().stream().map(Order::getId).toList();
        Map<Long, Integer> itemCounts = getItemCountsForOrders(orderIds);

        List<AdminOrderSummary> summaries = orderPage.getContent().stream()
                .map(o -> new AdminOrderSummary(
                        o.getId(),
                        o.getStatus(),
                        o.getTotalAmount().setScale(2, RoundingMode.HALF_UP),
                        itemCounts.getOrDefault(o.getId(), 0),
                        o.getCreatedAt(),
                        o.getUser() != null ? o.getUser().getName() : o.getShippingName(),
                        o.getUser() != null ? o.getUser().getEmail() : ""
                ))
                .toList();

        Page<AdminOrderSummary> summaryPage = new PageImpl<>(summaries, pageable, orderPage.getTotalElements());
        return PageResponse.from(summaryPage);
    }

    public OrderDetail getAdminOrder(Long orderId) {
        Order order = orderRepository.findByIdWithItems(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        return toDetail(order);
    }

    @Transactional
    public OrderDetail updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        entityManager.refresh(order);

        OrderStatus current = order.getStatus();
        OrderStatus target;
        try {
            target = OrderStatus.valueOf(request.status().trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid status: " + request.status());
        }

        if (current == OrderStatus.PLACED && target == OrderStatus.SHIPPED) {
            order.setStatus(OrderStatus.SHIPPED);
            orderRepository.save(order);
        } else if (current == OrderStatus.SHIPPED && target == OrderStatus.DELIVERED) {
            order.setStatus(OrderStatus.DELIVERED);
            orderRepository.save(order);
        } else if (current == OrderStatus.PLACED && target == OrderStatus.CANCELLED) {
            executeCancellation(order);
        } else {
            throw new ConflictException("Invalid status transition from " + current + " to " + target);
        }

        return toDetail(order);
    }

    private void executeCancellation(Order order) {
        List<OrderItem> items = order.getItems();
        List<OrderItem> sortedItems = items.stream()
                .sorted(Comparator.comparing(item -> item.getProduct().getId()))
                .toList();

        for (OrderItem item : sortedItems) {
            Long productId = item.getProduct().getId();
            Product product = productRepository.findByIdForUpdate(productId)
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));
            entityManager.refresh(product);

            product.setStock(product.getStock() + item.getQuantity());
            long newPurchaseCount = Math.max(0L, product.getPurchaseCount() - item.getQuantity());
            product.setPurchaseCount(newPurchaseCount);
            productRepository.save(product);
        }

        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);
        cacheEvictor.evictUser(order.getUserId());
    }

    private Map<Long, Integer> getItemCountsForOrders(List<Long> orderIds) {
        if (orderIds == null || orderIds.isEmpty()) {
            return Map.of();
        }
        List<Object[]> results = orderItemRepository.countItemsByOrderIds(orderIds);
        Map<Long, Integer> map = new HashMap<>();
        for (Object[] row : results) {
            Long orderId = (Long) row[0];
            int count = ((Number) row[1]).intValue();
            map.put(orderId, count);
        }
        return map;
    }

    private void validatePaging(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("Page index must not be negative");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("Page size must be between 1 and 50");
        }
    }

    private OrderDetail toDetail(Order order) {
        List<OrderItemDto> itemDtos = new ArrayList<>();
        int totalQuantity = 0;

        for (OrderItem item : order.getItems()) {
            Product p = item.getProduct();
            totalQuantity += item.getQuantity();
            itemDtos.add(new OrderItemDto(
                    p.getId(),
                    p.getName(),
                    p.getImageUrl(),
                    item.getQuantity(),
                    item.getUnitPrice().setScale(2, RoundingMode.HALF_UP)
            ));
        }

        return new OrderDetail(
                order.getId(),
                order.getStatus(),
                order.getTotalAmount().setScale(2, RoundingMode.HALF_UP),
                totalQuantity,
                order.getCreatedAt(),
                order.getPaymentMethod(),
                order.getShippingName(),
                order.getShippingPhone(),
                order.getShippingAddress(),
                itemDtos
        );
    }
}
