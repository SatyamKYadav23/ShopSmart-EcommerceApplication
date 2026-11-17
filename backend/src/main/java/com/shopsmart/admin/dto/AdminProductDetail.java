package com.shopsmart.admin.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record AdminProductDetail(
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
        Instant createdAt,
        boolean active
) {
}
