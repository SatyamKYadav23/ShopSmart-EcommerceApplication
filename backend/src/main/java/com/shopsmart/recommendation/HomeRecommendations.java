package com.shopsmart.recommendation;

import java.util.List;

public record HomeRecommendations(
        boolean personalized,
        List<RecommendationSection> sections
) {
}
