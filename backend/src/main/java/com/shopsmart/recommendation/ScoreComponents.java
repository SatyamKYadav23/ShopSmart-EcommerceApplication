package com.shopsmart.recommendation;

public record ScoreComponents(
        double category,
        double brand,
        double popularity,
        double rating,
        double recency
) {
    public double finalScore(RecommendationProperties.Weights weights) {
        return (category * weights.category())
                + (brand * weights.brand())
                + (popularity * weights.popularity())
                + (rating * weights.rating())
                + (recency * weights.recency());
    }

    public double finalScore(double categoryWeight, double brandWeight, double popularityWeight, double ratingWeight, double recencyWeight) {
        return (category * categoryWeight)
                + (brand * brandWeight)
                + (popularity * popularityWeight)
                + (rating * ratingWeight)
                + (recency * recencyWeight);
    }
}
