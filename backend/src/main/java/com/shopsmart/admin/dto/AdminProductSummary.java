package com.shopsmart.admin.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record AdminProductSummary(
        Long id,
        String name,
        String brand,
        Long categoryId,
        String categoryName,
        BigDecimal price,
        int stock,
        boolean active,
        String imageUrl,
        BigDecimal avgRating,
        int ratingCount,
        long viewCount,
        long purchaseCount,
        Instant createdAt
) {
}
