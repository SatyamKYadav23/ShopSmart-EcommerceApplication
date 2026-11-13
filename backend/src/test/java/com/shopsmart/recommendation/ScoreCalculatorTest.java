package com.shopsmart.recommendation;

import com.shopsmart.event.EventType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.data.Offset.offset;

class ScoreCalculatorTest {

    private Instant now;
    private ScoreCalculator calculator;
    private RecommendationProperties properties;

    @BeforeEach
    void setUp() {
        now = Instant.parse("2026-11-13T12:00:00Z");
        Clock fixedClock = Clock.fixed(now, ZoneOffset.UTC);
        properties = new RecommendationProperties();
        calculator = new ScoreCalculator(properties, fixedClock);
    }

    @Test
    @DisplayName("Decay: weight halves after 14 days, quarters after 28 days, full at 0 days, future gives full weight")
    void testDecayedWeight() {
        // full at 0 days
        assertThat(calculator.decayedWeight(EventType.VIEW, now)).isEqualTo(1.0);

        // halves after exactly 14 days
        assertThat(calculator.decayedWeight(EventType.VIEW, now.minus(Duration.ofDays(14))))
                .isCloseTo(0.5, offset(0.0001));

        // quarter after 28 days
        assertThat(calculator.decayedWeight(EventType.VIEW, now.minus(Duration.ofDays(28))))
                .isCloseTo(0.25, offset(0.0001));

        // future timestamp gives full weight (0 days decay)
        assertThat(calculator.decayedWeight(EventType.VIEW, now.plus(Duration.ofDays(3))))
                .isEqualTo(1.0);
    }

    @Test
    @DisplayName("Event weights map to 1, 3, 4, 6; one purchase outweighs five views on the same day")
    void testEventWeights() {
        assertThat(calculator.eventWeight(EventType.VIEW)).isEqualTo(1);
        assertThat(calculator.eventWeight(EventType.WISHLIST)).isEqualTo(3);
        assertThat(calculator.eventWeight(EventType.CART)).isEqualTo(4);
        assertThat(calculator.eventWeight(EventType.PURCHASE)).isEqualTo(6);

        double onePurchase = calculator.decayedWeight(EventType.PURCHASE, now);
        double fiveViews = 5 * calculator.decayedWeight(EventType.VIEW, now);
        assertThat(onePurchase).isGreaterThan(fiveViews);
    }

    @Test
    @DisplayName("PopularityScore: 0 when maxRaw is 0, reaches 1.0 at max, is monotonic, is concave")
    void testPopularityScore() {
        // 0 when maxRaw is 0
        assertThat(calculator.popularityScore(50.0, 0.0)).isEqualTo(0.0);
        assertThat(calculator.popularityScore(0.0, 0.0)).isEqualTo(0.0);

        // reaches 1.0 at max
        assertThat(calculator.popularityScore(100.0, 100.0)).isEqualTo(1.0);

        // monotonic
        double scoreLow = calculator.popularityScore(25.0, 100.0);
        double scoreMid = calculator.popularityScore(50.0, 100.0);
        double scoreHigh = calculator.popularityScore(75.0, 100.0);
        assertThat(scoreLow).isLessThan(scoreMid);
        assertThat(scoreMid).isLessThan(scoreHigh);

        // concave: raw = half of max gives more than 0.5
        assertThat(scoreMid).isGreaterThan(0.5);

        // never above 1
        assertThat(calculator.popularityScore(150.0, 100.0)).isEqualTo(1.0);
    }

    @Test
    @DisplayName("Bayesian rating: 5.0 with 1 vote scores LOWER than 4.6 with 200 votes; 0 votes gives 0.7; never above 1")
    void testBayesianRating() {
        double scoreOneVote = calculator.ratingScore(5.0, 1);
        double scoreManyVotes = calculator.ratingScore(4.6, 200);

        assertThat(scoreOneVote).isLessThan(scoreManyVotes);

        // 0 votes gives globalMean / 5 = 3.5 / 5 = 0.7
        assertThat(calculator.ratingScore(0.0, 0)).isCloseTo(0.7, offset(0.0001));
        assertThat(calculator.ratingScore(5.0, 0)).isCloseTo(0.7, offset(0.0001));

        // never above 1
        assertThat(calculator.ratingScore(5.0, 10000)).isLessThanOrEqualTo(1.0);
    }

    @Test
    @DisplayName("RecencyScore: 1.0 for now, 0.5 after 30 days, monotonic")
    void testRecencyScore() {
        assertThat(calculator.recencyScore(now)).isEqualTo(1.0);

        assertThat(calculator.recencyScore(now.minus(Duration.ofDays(30))))
                .isCloseTo(0.5, offset(0.0001));

        double score10 = calculator.recencyScore(now.minus(Duration.ofDays(10)));
        double score20 = calculator.recencyScore(now.minus(Duration.ofDays(20)));
        double score40 = calculator.recencyScore(now.minus(Duration.ofDays(40)));

        assertThat(score10).isGreaterThan(score20);
        assertThat(score20).isGreaterThan(score40);
    }

    @Test
    @DisplayName("DisplayScore: rounding and clamping (0 and 100)")
    void testDisplayScore() {
        assertThat(calculator.displayScore(0.756)).isEqualTo(76);
        assertThat(calculator.displayScore(0.754)).isEqualTo(75);
        assertThat(calculator.displayScore(-0.10)).isEqualTo(0);
        assertThat(calculator.displayScore(1.15)).isEqualTo(100);
        assertThat(calculator.displayScore(0.0)).isEqualTo(0);
        assertThat(calculator.displayScore(1.0)).isEqualTo(100);
    }

    @Test
    @DisplayName("Reason: each of the six outcomes, plus priority")
    void testReason() {
        // 1. category >= 0.6
        ScoreComponents c1 = new ScoreComponents(0.65, 0.1, 0.1, 0.1, 0.1);
        assertThat(calculator.reason(c1, "Electronics", "Sony"))
                .isEqualTo("Popular in Electronics \u2014 you browse this often");

        // 2. brand >= 0.6
        ScoreComponents c2 = new ScoreComponents(0.2, 0.65, 0.1, 0.1, 0.1);
        assertThat(calculator.reason(c2, "Electronics", "Sony"))
                .isEqualTo("More from Sony");

        // 3. popularity >= 0.7
        ScoreComponents c3 = new ScoreComponents(0.2, 0.2, 0.75, 0.1, 0.1);
        assertThat(calculator.reason(c3, "Electronics", "Sony"))
                .isEqualTo("Trending right now");

        // 4. rating >= 0.8
        ScoreComponents c4 = new ScoreComponents(0.2, 0.2, 0.2, 0.85, 0.1);
        assertThat(calculator.reason(c4, "Electronics", "Sony"))
                .isEqualTo("Highly rated by shoppers");

        // 5. recency >= 0.7
        ScoreComponents c5 = new ScoreComponents(0.2, 0.2, 0.2, 0.2, 0.75);
        assertThat(calculator.reason(c5, "Electronics", "Sony"))
                .isEqualTo("New arrival");

        // 6. default
        ScoreComponents c6 = new ScoreComponents(0.2, 0.2, 0.2, 0.2, 0.2);
        assertThat(calculator.reason(c6, "Electronics", "Sony"))
                .isEqualTo("Picked for you");

        // Priority: if category and brand and popularity all match threshold, category wins
        ScoreComponents cPriority1 = new ScoreComponents(0.7, 0.8, 0.9, 0.9, 0.9);
        assertThat(calculator.reason(cPriority1, "Shoes", "Puma"))
                .isEqualTo("Popular in Shoes \u2014 you browse this often");

        // Priority: if brand and popularity match, brand wins
        ScoreComponents cPriority2 = new ScoreComponents(0.5, 0.7, 0.8, 0.9, 0.9);
        assertThat(calculator.reason(cPriority2, "Shoes", "Puma"))
                .isEqualTo("More from Puma");
    }
}
