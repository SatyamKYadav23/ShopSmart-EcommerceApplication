package com.shopsmart.recommendation;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.math.BigDecimal;

public record RecommendedProduct(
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
        int score,
        String reason,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        ScoreBreakdown breakdown
) {
}
