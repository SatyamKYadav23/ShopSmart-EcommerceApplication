package com.shopsmart.recommendation;

import java.util.List;

public record ExplainResponse(
        boolean personalized,
        List<RecommendationSection> sections,
        AffinityBlock affinity
) {
}
