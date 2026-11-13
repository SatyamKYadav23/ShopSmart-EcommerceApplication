package com.shopsmart.recommendation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.context.ConfigurationPropertiesAutoConfiguration;
import org.springframework.boot.autoconfigure.validation.ValidationAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.assertj.core.api.Assertions.assertThat;

class RecommendationPropertiesValidationTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(
                    ConfigurationPropertiesAutoConfiguration.class,
                    ValidationAutoConfiguration.class
            ))
            .withUserConfiguration(RecommendationProperties.class);

    @Test
    @DisplayName("Default properties bind and validate successfully")
    void defaultProperties_passValidation() {
        runner.run(context -> {
            assertThat(context).hasNotFailed();
            RecommendationProperties properties = context.getBean(RecommendationProperties.class);
            assertThat(properties.getHalfLifeDays()).isEqualTo(14);
            assertThat(properties.getLookbackDays()).isEqualTo(60);
            assertThat(properties.getWeights().category()).isEqualTo(0.40);
        });
    }

    @Test
    @DisplayName("Startup validation fails when weights sum to 0.90")
    void weightsSumToNinetyPercent_failsStartup() {
        runner.withPropertyValues(
                "shopsmart.recommendation.weights.category=0.30"
        ).run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseInstanceOf(org.springframework.boot.context.properties.bind.validation.BindValidationException.class);
            assertThat(context.getStartupFailure().getCause().getCause().getMessage())
                    .contains("The five recommendation weights must sum to 1.0");
        });
    }

    @Test
    @DisplayName("Startup validation fails when a weight is negative")
    void negativeWeight_failsStartup() {
        runner.withPropertyValues(
                "shopsmart.recommendation.weights.category=-0.10",
                "shopsmart.recommendation.weights.brand=0.65"
        ).run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseInstanceOf(org.springframework.boot.context.properties.bind.validation.BindValidationException.class);
            assertThat(context.getStartupFailure().getCause().getCause().getMessage())
                    .contains("must be greater than or equal to 0.0");
        });
    }

    @Test
    @DisplayName("Startup validation fails when half-life is 0")
    void halfLifeZero_failsStartup() {
        runner.withPropertyValues(
                "shopsmart.recommendation.half-life-days=0"
        ).run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseInstanceOf(org.springframework.boot.context.properties.bind.validation.BindValidationException.class);
            assertThat(context.getStartupFailure().getCause().getCause().getMessage())
                    .contains("half-life-days must be > 0");
        });
    }

    @Test
    @DisplayName("Startup validation fails when max-per-category is 0")
    void maxPerCategoryZero_failsStartup() {
        runner.withPropertyValues(
                "shopsmart.recommendation.max-per-category=0"
        ).run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseInstanceOf(org.springframework.boot.context.properties.bind.validation.BindValidationException.class);
            assertThat(context.getStartupFailure().getCause().getCause().getMessage())
                    .contains("max-per-category must be >= 1");
        });
    }

    @Test
    @DisplayName("Startup validation fails when trending weights do not sum to 1.0")
    void trendingWeightsNotSumToOne_failsStartup() {
        runner.withPropertyValues(
                "shopsmart.recommendation.trending.popularity=0.50",
                "shopsmart.recommendation.trending.rating=0.40"
        ).run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseInstanceOf(org.springframework.boot.context.properties.bind.validation.BindValidationException.class);
            assertThat(context.getStartupFailure().getCause().getCause().getMessage())
                    .contains("The two trending weights must sum to 1.0");
        });
    }

    @Test
    @DisplayName("Startup validation fails when section size is less than 1")
    void sectionSizeLessThanOne_failsStartup() {
        runner.withPropertyValues(
                "shopsmart.recommendation.home-section-size=0"
        ).run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure())
                    .hasRootCauseInstanceOf(org.springframework.boot.context.properties.bind.validation.BindValidationException.class);
            assertThat(context.getStartupFailure().getCause().getCause().getMessage())
                    .contains("home-section-size must be >= 1");
        });
    }
}
