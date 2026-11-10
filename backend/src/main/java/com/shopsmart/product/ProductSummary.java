package com.shopsmart.product;

import java.math.BigDecimal;

public record ProductSummary(
        Long id,
        String name,
        BigDecimal price,
        String brand,
        Long categoryId,
        String categoryName,
        String imageUrl,
        BigDecimal avgRating,
        int ratingCount,
        int stock
) {
}
