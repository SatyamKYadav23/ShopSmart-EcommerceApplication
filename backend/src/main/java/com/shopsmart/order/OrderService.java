package com.shopsmart.order;

import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.common.BadRequestException;
import com.shopsmart.common.ConflictException;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.event.EventType;
import com.shopsmart.event.UserEvent;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OrderService {

    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserEventRepository userEventRepository;
    private final EntityManager entityManager;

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

        return toDetail(savedOrder);
    }

    public OrderDetail getOrder(Long userId, Long orderId) {
        Order order = orderRepository.findByIdAndUserId(orderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        return toDetail(order);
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
