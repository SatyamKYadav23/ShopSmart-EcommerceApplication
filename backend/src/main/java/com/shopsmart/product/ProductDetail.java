package com.shopsmart.product;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductDetail(
        Long id,
        String name,
        BigDecimal price,
        String brand,
        Long categoryId,
        String categoryName,
        String imageUrl,
        BigDecimal avgRating,
        int ratingCount,
        int stock,
        String description,
        long viewCount,
        long purchaseCount,
        Instant createdAt
) {
}
