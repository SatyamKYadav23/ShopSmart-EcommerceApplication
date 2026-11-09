package com.shopsmart.category;

public final class SlugUtils {

    private SlugUtils() {}

    /**
     * Converts an input string into a URL-friendly slug:
     * - trim and lowercase
     * - replaces '&' and any run of non-alphanumeric characters with a single hyphen
     * - strips leading and trailing hyphens
     *
     * Examples:
     * - "Home & Kitchen" -> "home-kitchen"
     * - "Test Category 123" -> "test-category-123"
     */
    public static String toSlug(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        return input.trim()
                .toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
    }
}
