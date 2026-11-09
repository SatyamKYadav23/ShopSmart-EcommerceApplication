package com.shopsmart.category;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SlugUtilsTest {

    @Test
    @DisplayName("Generates expected slugs matching specifications and examples")
    void toSlug_transformsStringsCorrectly() {
        assertThat(SlugUtils.toSlug("Home & Kitchen")).isEqualTo("home-kitchen");
        assertThat(SlugUtils.toSlug("Test Category 123")).isEqualTo("test-category-123");
        assertThat(SlugUtils.toSlug("Electronics")).isEqualTo("electronics");
        assertThat(SlugUtils.toSlug("  -- Hello && World --  ")).isEqualTo("hello-world");
        assertThat(SlugUtils.toSlug("Special!@#$%^&*()_+Characters")).isEqualTo("special-characters");
        assertThat(SlugUtils.toSlug("Multiple   Spaces   Here")).isEqualTo("multiple-spaces-here");
    }

    @Test
    @DisplayName("Handles empty and null strings gracefully")
    void toSlug_handlesNullAndEmpty() {
        assertThat(SlugUtils.toSlug(null)).isEmpty();
        assertThat(SlugUtils.toSlug("")).isEmpty();
        assertThat(SlugUtils.toSlug("    ")).isEmpty();
    }
}
