package com.shopsmart.recommendation;

import com.shopsmart.event.EventType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

@Component
@RequiredArgsConstructor
public class ScoreCalculator {

    private final RecommendationProperties properties;
    private final Clock clock;

    public int eventWeight(EventType type) {
        if (type == null) {
            return 0;
        }
        return switch (type) {
            case VIEW -> properties.getEventWeights().view();
            case WISHLIST -> properties.getEventWeights().wishlist();
            case CART -> properties.getEventWeights().cart();
            case PURCHASE -> properties.getEventWeights().purchase();
        };
    }

    public double decayedWeight(EventType type, Instant eventTime) {
        Instant now = clock.instant();
        double daysSince = 0.0;
        if (eventTime.isBefore(now)) {
            Duration duration = Duration.between(eventTime, now);
            daysSince = duration.toNanos() / 86_400_000_000_000.0;
        }
        double halfLife = properties.getHalfLifeDays();
        double factor = Math.pow(0.5, daysSince / halfLife);
        return eventWeight(type) * factor;
    }

    public double popularityRaw(long purchaseCount, long viewCount) {
        return (double) properties.getPopularityPurchaseFactor() * purchaseCount + viewCount;
    }

    public double popularityScore(double raw, double maxRaw) {
        if (maxRaw <= 0.0 || raw <= 0.0) {
            return 0.0;
        }
        double score = Math.log(1.0 + raw) / Math.log(1.0 + maxRaw);
        return Math.min(1.0, Math.max(0.0, score));
    }

    public double bayesianAverage(double avgRating, int ratingCount) {
        double globalMean = properties.getBayes().globalMean();
        int minVotes = properties.getBayes().minVotes();
        return (avgRating * ratingCount + globalMean * minVotes) / (ratingCount + minVotes);
    }

    public double ratingScore(double avgRating, int ratingCount) {
        return ratingScore(bayesianAverage(avgRating, ratingCount));
    }

    public double ratingScore(double bayesianAverage) {
        return Math.min(1.0, Math.max(0.0, bayesianAverage / 5.0));
    }

    public double recencyScore(Instant createdAt) {
        Instant now = clock.instant();
        double ageInDays = 0.0;
        if (createdAt.isBefore(now)) {
            Duration duration = Duration.between(createdAt, now);
            ageInDays = duration.toNanos() / 86_400_000_000_000.0;
        }
        double halfLife = properties.getRecencyHalfLifeDays();
        double score = Math.pow(0.5, ageInDays / halfLife);
        return Math.min(1.0, Math.max(0.0, score));
    }

    public int displayScore(double finalScore) {
        long rounded = Math.round(finalScore * 100.0);
        return (int) Math.min(100L, Math.max(0L, rounded));
    }

    public String reason(ScoreComponents c, String categoryName, String brand) {
        if (c.category() >= 0.6) {
            String cat = (categoryName != null && !categoryName.trim().isEmpty()) ? categoryName.trim() : "this category";
            return "Popular in " + cat + " \u2014 you browse this often";
        }
        if (c.brand() >= 0.6) {
            String b = (brand != null && !brand.trim().isEmpty()) ? brand.trim() : "this brand";
            return "More from " + b;
        }
        if (c.popularity() >= 0.7) {
            return "Trending right now";
        }
        if (c.rating() >= 0.8) {
            return "Highly rated by shoppers";
        }
        if (c.recency() >= 0.7) {
            return "New arrival";
        }
        return "Picked for you";
    }
}
