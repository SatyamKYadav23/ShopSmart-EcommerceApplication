package com.shopsmart.recommendation;

import com.shopsmart.event.EventType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.data.Offset.offset;

class AffinityBuilderTest {

    private Instant now;
    private AffinityBuilder builder;

    @BeforeEach
    void setUp() {
        now = Instant.parse("2026-11-13T12:00:00Z");
        Clock fixedClock = Clock.fixed(now, ZoneOffset.UTC);
        RecommendationProperties properties = new RecommendationProperties();
        ScoreCalculator calculator = new ScoreCalculator(properties, fixedClock);
        builder = new AffinityBuilder(properties, calculator, fixedClock);
    }

    @Test
    @DisplayName("Top category and top brand are exactly 1.0, others are proportional")
    void testAffinityNormalization() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.PURCHASE, now, 101L, 10L, "Nike"),
                new AffinityEvent(EventType.PURCHASE, now, 102L, 10L, "Nike"),
                new AffinityEvent(EventType.PURCHASE, now, 103L, 20L, "Adidas")
        );

        UserAffinity affinity = builder.build(events);

        assertThat(affinity.empty()).isFalse();
        assertThat(affinity.categoryAffinity().get(10L)).isEqualTo(1.0);
        assertThat(affinity.categoryAffinity().get(20L)).isCloseTo(0.5, offset(0.0001));

        assertThat(affinity.brandAffinity().get("nike")).isEqualTo(1.0);
        assertThat(affinity.brandAffinity().get("adidas")).isCloseTo(0.5, offset(0.0001));
    }

    @Test
    @DisplayName("Events older than 60 days are ignored")
    void testEventsOlderThanLookbackIgnored() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.PURCHASE, now.minus(Duration.ofDays(61)), 101L, 10L, "Nike"),
                new AffinityEvent(EventType.VIEW, now.minus(Duration.ofDays(10)), 102L, 20L, "Puma")
        );

        UserAffinity affinity = builder.build(events);

        assertThat(affinity.empty()).isFalse();
        assertThat(affinity.categoryAffinity()).containsKey(20L);
        assertThat(affinity.categoryAffinity()).doesNotContainKey(10L);
        assertThat(affinity.brandAffinity()).containsKey("puma");
        assertThat(affinity.brandAffinity()).doesNotContainKey("nike");
    }

    @Test
    @DisplayName("Empty is true when nothing survives the lookback filter")
    void testEmptyWhenNothingSurvives() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.PURCHASE, now.minus(Duration.ofDays(65)), 101L, 10L, "Nike"),
                new AffinityEvent(EventType.VIEW, now.minus(Duration.ofDays(80)), 102L, 20L, "Puma")
        );

        UserAffinity affinity = builder.build(events);
        assertThat(affinity.empty()).isTrue();
        assertThat(affinity.categoryAffinity()).isEmpty();
        assertThat(affinity.brandAffinity()).isEmpty();
    }

    @Test
    @DisplayName("Null or blank brand is ignored")
    void testNullOrBlankBrandIgnored() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.PURCHASE, now, 101L, 10L, null),
                new AffinityEvent(EventType.PURCHASE, now, 102L, 10L, "   "),
                new AffinityEvent(EventType.PURCHASE, now, 103L, 20L, "Sony")
        );

        UserAffinity affinity = builder.build(events);
        assertThat(affinity.empty()).isFalse();
        assertThat(affinity.categoryAffinity()).containsKey(10L);
        assertThat(affinity.categoryAffinity()).containsKey(20L);

        assertThat(affinity.brandAffinity()).hasSize(1);
        assertThat(affinity.brandAffinity()).containsKey("sony");
    }

    @Test
    @DisplayName("A recent event outweighs an older one of the same type")
    void testRecentOutweighsOlder() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.VIEW, now, 101L, 1L, "BrandA"),
                new AffinityEvent(EventType.VIEW, now.minus(Duration.ofDays(14)), 102L, 2L, "BrandB")
        );

        UserAffinity affinity = builder.build(events);
        assertThat(affinity.categoryAffinity().get(1L)).isGreaterThan(affinity.categoryAffinity().get(2L));
        assertThat(affinity.brandAffinity().get("branda")).isGreaterThan(affinity.brandAffinity().get("brandb"));
    }

    @Test
    @DisplayName("Brand keys are case-insensitive and lower-cased")
    void testBrandKeysCaseInsensitive() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.VIEW, now, 101L, 1L, "Apple"),
                new AffinityEvent(EventType.VIEW, now, 102L, 1L, "APPLE"),
                new AffinityEvent(EventType.VIEW, now, 103L, 1L, "apple")
        );

        UserAffinity affinity = builder.build(events);
        assertThat(affinity.brandAffinity()).hasSize(1);
        assertThat(affinity.brandAffinity()).containsKey("apple");
        assertThat(affinity.brandAffinity().get("apple")).isEqualTo(1.0);
    }

    @Test
    @DisplayName("topCategories ordering by affinity descending, tie-break by category ID ascending")
    void testTopCategoriesOrderingAndTieBreak() {
        List<AffinityEvent> events = List.of(
                new AffinityEvent(EventType.VIEW, now, 101L, 30L, "A"),
                new AffinityEvent(EventType.VIEW, now, 102L, 30L, "A"),
                new AffinityEvent(EventType.VIEW, now, 103L, 50L, "B"),
                new AffinityEvent(EventType.VIEW, now, 104L, 10L, "C")
        );

        UserAffinity affinity = builder.build(events);

        List<Long> top = affinity.topCategories(3);
        assertThat(top).containsExactly(30L, 10L, 50L);

        List<Long> topViaBuilder = builder.topCategories(affinity, 2);
        assertThat(topViaBuilder).containsExactly(30L, 10L);
    }
}
