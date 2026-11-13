package com.shopsmart.recommendation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ScoreComponentsTest {

    @Test
    @DisplayName("finalScore uses the configured weights; with different weights two sample products swap order")
    void testFinalScoreAndWeightSwapping() {
        RecommendationProperties.Weights defaultWeights = new RecommendationProperties.Weights(
                0.40, 0.15, 0.20, 0.15, 0.10
        );

        // Product A: High category affinity (0.9), low popularity (0.1)
        ScoreComponents productA = new ScoreComponents(0.9, 0.5, 0.1, 0.5, 0.5);

        // Product B: Low category affinity (0.1), high popularity (0.9)
        ScoreComponents productB = new ScoreComponents(0.1, 0.5, 0.9, 0.5, 0.5);

        // Under default weights (category 0.40 > popularity 0.20)
        double scoreADefault = productA.finalScore(defaultWeights);
        double scoreBDefault = productB.finalScore(defaultWeights);

        assertThat(scoreADefault)
                .as("Product A should outrank Product B when category weight is high")
                .isGreaterThan(scoreBDefault);

        // Under popularity-heavy weights (category 0.10, popularity 0.50)
        RecommendationProperties.Weights popularityHeavyWeights = new RecommendationProperties.Weights(
                0.10, 0.15, 0.50, 0.15, 0.10
        );

        double scoreAPopularity = productA.finalScore(popularityHeavyWeights);
        double scoreBPopularity = productB.finalScore(popularityHeavyWeights);

        assertThat(scoreBPopularity)
                .as("Product B should outrank Product A when popularity weight is high")
                .isGreaterThan(scoreAPopularity);
    }
}
