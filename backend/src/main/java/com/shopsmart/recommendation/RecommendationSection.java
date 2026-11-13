package com.shopsmart.recommendation;

import java.util.List;

public record RecommendationSection(
        String key,
        String title,
        List<RecommendedProduct> items
) {
}
