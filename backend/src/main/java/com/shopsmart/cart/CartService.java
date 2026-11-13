package com.shopsmart.cart;

import com.shopsmart.common.BadRequestException;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductMapper;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.recommendation.RecommendationCacheEvictor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CartService {

    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final ProductMapper productMapper;
    private final RecommendationCacheEvictor cacheEvictor;

    public CartResponse getCart(Long userId) {
        List<CartItem> items = cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(userId);
        List<CartLine> lines = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        int itemCount = 0;

        for (CartItem item : items) {
            Product product = item.getProduct();
            if (product != null && product.isActive()) {
                BigDecimal price = product.getPrice().setScale(2, RoundingMode.HALF_UP);
                BigDecimal lineTotal = price.multiply(BigDecimal.valueOf(item.getQuantity())).setScale(2, RoundingMode.HALF_UP);
                subtotal = subtotal.add(lineTotal);
                itemCount += item.getQuantity();

                lines.add(new CartLine(
                        item.getId(),
                        productMapper.toSummary(product),
                        item.getQuantity(),
                        lineTotal
                ));
            }
        }

        return new CartResponse(lines, subtotal, itemCount);
    }

    @Transactional
    public CartResponse addItem(Long userId, AddCartItemRequest request) {
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                return doAddItem(userId, request);
            } catch (DataIntegrityViolationException ex) {
                if (attempt == 1) {
                    throw ex;
                }
                log.warn("Unique constraint race detected for user {} and product {}, retrying...", userId, request.productId());
            }
        }
        return getCart(userId);
    }

    private CartResponse doAddItem(Long userId, AddCartItemRequest request) {
        Product product = productRepository.findById(request.productId())
                .filter(Product::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + request.productId()));

        if (product.getStock() <= 0) {
            throw new BadRequestException("Out of stock");
        }

        Optional<CartItem> existingOpt = cartItemRepository.findByUserIdAndProductId(userId, product.getId());
        int currentQty = existingOpt.map(CartItem::getQuantity).orElse(0);
        int resultingQty = currentQty + request.quantity();

        if (resultingQty > product.getStock()) {
            throw new BadRequestException("Only " + product.getStock() + " left in stock");
        }

        if (existingOpt.isPresent()) {
            CartItem existing = existingOpt.get();
            existing.setQuantity(resultingQty);
            cartItemRepository.save(existing);
        } else {
            CartItem newItem = CartItem.builder()
                    .userId(userId)
                    .product(product)
                    .quantity(resultingQty)
                    .addedAt(Instant.now())
                    .build();
            cartItemRepository.saveAndFlush(newItem);
        }

        cacheEvictor.evictUser(userId);
        return getCart(userId);
    }

    @Transactional
    public CartResponse updateItem(Long userId, Long itemId, UpdateCartItemRequest request) {
        CartItem item = cartItemRepository.findByIdAndUserId(itemId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found with id: " + itemId));

        Product product = item.getProduct();
        if (product.getStock() <= 0) {
            throw new BadRequestException("Out of stock");
        }

        if (request.quantity() > product.getStock()) {
            throw new BadRequestException("Only " + product.getStock() + " left in stock");
        }

        item.setQuantity(request.quantity());
        cartItemRepository.save(item);

        cacheEvictor.evictUser(userId);
        return getCart(userId);
    }

    @Transactional
    public CartResponse deleteItem(Long userId, Long itemId) {
        CartItem item = cartItemRepository.findByIdAndUserId(itemId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found with id: " + itemId));

        cartItemRepository.delete(item);

        cacheEvictor.evictUser(userId);
        return getCart(userId);
    }

    @Transactional
    public void clearCart(Long userId) {
        cartItemRepository.deleteByUserId(userId);
        cacheEvictor.evictUser(userId);
    }
}
