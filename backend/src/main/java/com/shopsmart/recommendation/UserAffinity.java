package com.shopsmart.recommendation;

import java.util.Comparator;
import java.util.List;
import java.util.Map;

public record UserAffinity(
        Map<Long, Double> categoryAffinity,
        Map<String, Double> brandAffinity,
        boolean empty
) {
    public List<Long> topCategories(int n) {
        if (categoryAffinity == null || categoryAffinity.isEmpty() || n <= 0) {
            return List.of();
        }
        return categoryAffinity.entrySet().stream()
                .sorted(Comparator.<Map.Entry<Long, Double>>comparingDouble(Map.Entry::getValue).reversed()
                        .thenComparing(Map.Entry::getKey))
                .limit(n)
                .map(Map.Entry::getKey)
                .toList();
    }
}
