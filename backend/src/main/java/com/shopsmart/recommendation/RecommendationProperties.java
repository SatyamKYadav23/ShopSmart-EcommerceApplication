package com.shopsmart.recommendation;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import org.springframework.validation.annotation.Validated;

@Component
@ConfigurationProperties(prefix = "shopsmart.recommendation")
@Validated
@Getter
@Setter
public class RecommendationProperties implements InitializingBean {

    @Min(value = 1, message = "half-life-days must be > 0")
    private int halfLifeDays = 14;

    @Min(value = 1, message = "lookback-days must be > 0")
    private int lookbackDays = 60;

    @Valid
    @NotNull
    private EventWeights eventWeights = new EventWeights(1, 3, 4, 6);

    @Valid
    @NotNull
    private Weights weights = new Weights(0.40, 0.15, 0.20, 0.15, 0.10);

    @Valid
    @NotNull
    private Bayes bayes = new Bayes(3.5, 5);

    private int popularityPurchaseFactor = 5;

    @Min(value = 1, message = "recency-half-life-days must be > 0")
    private int recencyHalfLifeDays = 30;

    @Valid
    @NotNull
    private TrendingWeights trending = new TrendingWeights(0.6, 0.4);

    @Valid
    @NotNull
    private SimilarWeights similar = new SimilarWeights(0.5, 0.2, 0.2, 0.30, 0.1);

    private int candidateLimit = 300;

    @Min(value = 1, message = "max-per-category must be >= 1")
    private int maxPerCategory = 4;

    @Min(value = 1, message = "home-section-size must be >= 1")
    private int homeSectionSize = 12;

    @Min(value = 1, message = "because-viewed-size must be >= 1")
    private int becauseViewedSize = 8;

    @Min(value = 1, message = "similar-size must be >= 1")
    private int similarSize = 8;

    private int excludePurchasedDays = 30;
    private boolean excludeCart = true;
    private boolean cacheEnabled = true;
    private int cacheTtlSeconds = 120;
    private int globalCacheTtlSeconds = 300;

    public record EventWeights(
            @Min(0) int view,
            @Min(0) int wishlist,
            @Min(0) int cart,
            @Min(0) int purchase
    ) {}

    public record Weights(
            @DecimalMin("0.0") double category,
            @DecimalMin("0.0") double brand,
            @DecimalMin("0.0") double popularity,
            @DecimalMin("0.0") double rating,
            @DecimalMin("0.0") double recency
    ) {}

    public record Bayes(
            double globalMean,
            int minVotes
    ) {}

    public record TrendingWeights(
            @DecimalMin("0.0") double popularity,
            @DecimalMin("0.0") double rating
    ) {}

    public record SimilarWeights(
            @DecimalMin("0.0") double category,
            @DecimalMin("0.0") double brand,
            @DecimalMin("0.0") double priceBandShare,
            @DecimalMin("0.0") double priceBand,
            @DecimalMin("0.0") double rating
    ) {}

    @AssertTrue(message = "The five recommendation weights must sum to 1.0 (tolerance 0.001)")
    public boolean isWeightsSumValid() {
        if (weights == null) return false;
        double sum = weights.category() + weights.brand() + weights.popularity() + weights.rating() + weights.recency();
        return Math.abs(sum - 1.0) <= 0.001;
    }

    @AssertTrue(message = "The two trending weights must sum to 1.0 (tolerance 0.001)")
    public boolean isTrendingWeightsSumValid() {
        if (trending == null) return false;
        double sum = trending.popularity() + trending.rating();
        return Math.abs(sum - 1.0) <= 0.001;
    }

    @Override
    public void afterPropertiesSet() {
        validate();
    }

    public void validate() {
        if (halfLifeDays <= 0) {
            throw new IllegalStateException("shopsmart.recommendation.half-life-days must be > 0, got " + halfLifeDays);
        }
        if (lookbackDays <= 0) {
            throw new IllegalStateException("shopsmart.recommendation.lookback-days must be > 0, got " + lookbackDays);
        }
        if (recencyHalfLifeDays <= 0) {
            throw new IllegalStateException("shopsmart.recommendation.recency-half-life-days must be > 0, got " + recencyHalfLifeDays);
        }
        if (eventWeights == null || eventWeights.view() < 0 || eventWeights.wishlist() < 0 || eventWeights.cart() < 0 || eventWeights.purchase() < 0) {
            throw new IllegalStateException("shopsmart.recommendation.event-weights must not be negative");
        }
        if (weights == null) {
            throw new IllegalStateException("shopsmart.recommendation.weights must be configured");
        }
        if (weights.category() < 0 || weights.brand() < 0 || weights.popularity() < 0 || weights.rating() < 0 || weights.recency() < 0) {
            throw new IllegalStateException("shopsmart.recommendation.weights must not be negative");
        }
        double weightsSum = weights.category() + weights.brand() + weights.popularity() + weights.rating() + weights.recency();
        if (Math.abs(weightsSum - 1.0) > 0.001) {
            throw new IllegalStateException(String.format("shopsmart.recommendation.weights must sum to 1.0 (tolerance 0.001), got %.4f", weightsSum));
        }
        if (trending == null) {
            throw new IllegalStateException("shopsmart.recommendation.trending must be configured");
        }
        if (trending.popularity() < 0 || trending.rating() < 0) {
            throw new IllegalStateException("shopsmart.recommendation.trending weights must not be negative");
        }
        double trendingSum = trending.popularity() + trending.rating();
        if (Math.abs(trendingSum - 1.0) > 0.001) {
            throw new IllegalStateException(String.format("shopsmart.recommendation.trending weights must sum to 1.0 (tolerance 0.001), got %.4f", trendingSum));
        }
        if (similar != null) {
            if (similar.category() < 0 || similar.brand() < 0 || similar.priceBandShare() < 0 || similar.priceBand() < 0 || similar.rating() < 0) {
                throw new IllegalStateException("shopsmart.recommendation.similar weights must not be negative");
            }
        }
        if (maxPerCategory < 1) {
            throw new IllegalStateException("shopsmart.recommendation.max-per-category must be >= 1, got " + maxPerCategory);
        }
        if (homeSectionSize < 1) {
            throw new IllegalStateException("shopsmart.recommendation.home-section-size must be >= 1, got " + homeSectionSize);
        }
        if (becauseViewedSize < 1) {
            throw new IllegalStateException("shopsmart.recommendation.because-viewed-size must be >= 1, got " + becauseViewedSize);
        }
        if (similarSize < 1) {
            throw new IllegalStateException("shopsmart.recommendation.similar-size must be >= 1, got " + similarSize);
        }
    }
}
