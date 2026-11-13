package com.shopsmart.recommendation;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Component
@RequiredArgsConstructor
public class AffinityBuilder {

    private final RecommendationProperties properties;
    private final ScoreCalculator scoreCalculator;
    private final Clock clock;

    public UserAffinity build(List<AffinityEvent> events) {
        if (events == null || events.isEmpty()) {
            return new UserAffinity(Map.of(), Map.of(), true);
        }

        Instant now = clock.instant();
        Instant cutoff = now.minus(Duration.ofDays(properties.getLookbackDays()));

        List<AffinityEvent> surviving = events.stream()
                .filter(e -> e.createdAt() != null && !e.createdAt().isBefore(cutoff))
                .toList();

        if (surviving.isEmpty()) {
            return new UserAffinity(Map.of(), Map.of(), true);
        }

        Map<Long, Double> rawCategory = new HashMap<>();
        Map<String, Double> rawBrand = new HashMap<>();

        for (AffinityEvent event : surviving) {
            double weight = scoreCalculator.decayedWeight(event.type(), event.createdAt());
            rawCategory.merge(event.categoryId(), weight, Double::sum);

            if (event.brand() != null && !event.brand().trim().isEmpty()) {
                String normalizedBrand = event.brand().trim().toLowerCase(Locale.ROOT);
                rawBrand.merge(normalizedBrand, weight, Double::sum);
            }
        }

        Map<Long, Double> categoryAffinity = new HashMap<>();
        double maxCategory = rawCategory.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        if (maxCategory > 0.0) {
            for (Map.Entry<Long, Double> entry : rawCategory.entrySet()) {
                categoryAffinity.put(entry.getKey(), entry.getValue() / maxCategory);
            }
        }

        Map<String, Double> brandAffinity = new HashMap<>();
        double maxBrand = rawBrand.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        if (maxBrand > 0.0) {
            for (Map.Entry<String, Double> entry : rawBrand.entrySet()) {
                brandAffinity.put(entry.getKey(), entry.getValue() / maxBrand);
            }
        }

        return new UserAffinity(
                Collections.unmodifiableMap(categoryAffinity),
                Collections.unmodifiableMap(brandAffinity),
                false
        );
    }

    public List<Long> topCategories(UserAffinity affinity, int n) {
        if (affinity == null) {
            return List.of();
        }
        return affinity.topCategories(n);
    }
}
