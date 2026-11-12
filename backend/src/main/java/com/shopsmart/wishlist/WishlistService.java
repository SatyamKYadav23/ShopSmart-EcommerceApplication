package com.shopsmart.wishlist;

import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductMapper;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.product.ProductSummary;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WishlistService {

    private final WishlistItemRepository wishlistItemRepository;
    private final ProductRepository productRepository;
    private final ProductMapper productMapper;

    public List<ProductSummary> getWishlist(Long userId) {
        return wishlistItemRepository.findByUserIdOrderByAddedAtDescIdDesc(userId).stream()
                .map(WishlistItem::getProduct)
                .filter(Objects::nonNull)
                .filter(Product::isActive)
                .map(productMapper::toSummary)
                .toList();
    }

    public List<Long> getWishlistIds(Long userId) {
        return wishlistItemRepository.findByUserIdOrderByAddedAtDescIdDesc(userId).stream()
                .map(WishlistItem::getProduct)
                .filter(Objects::nonNull)
                .filter(Product::isActive)
                .map(Product::getId)
                .toList();
    }

    public WishlistAddResult addToWishlist(Long userId, Long productId) {
        Product product = productRepository.findById(productId)
                .filter(Product::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));

        Optional<WishlistItem> existing = wishlistItemRepository.findByUserIdAndProductId(userId, productId);
        if (existing.isPresent()) {
            return new WishlistAddResult(productMapper.toSummary(product), false);
        }

        try {
            WishlistItem item = WishlistItem.builder()
                    .userId(userId)
                    .product(product)
                    .addedAt(Instant.now())
                    .build();
            wishlistItemRepository.saveAndFlush(item);
            return new WishlistAddResult(productMapper.toSummary(product), true);
        } catch (DataIntegrityViolationException e) {
            log.info("Wishlist item unique constraint violation for user {} and product {}, treating as already added", userId, productId);
            return new WishlistAddResult(productMapper.toSummary(product), false);
        }
    }

    @Transactional
    public void removeFromWishlist(Long userId, Long productId) {
        wishlistItemRepository.deleteByUserIdAndProductId(userId, productId);
    }
}
