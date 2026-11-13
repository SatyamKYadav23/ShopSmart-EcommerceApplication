package com.shopsmart.recommendation;

public record ScoreBreakdown(
        double categoryScore,
        double brandScore,
        double popularityScore,
        double ratingScore,
        double recencyScore,
        double finalScore
) {
}
