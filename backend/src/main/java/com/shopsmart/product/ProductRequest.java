package com.shopsmart.product;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record ProductRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 200, message = "Name must not exceed 200 characters")
        String name,

        @Size(max = 5000, message = "Description must not exceed 5000 characters")
        String description,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.00", message = "Price must be non-negative")
        @Digits(integer = 8, fraction = 2, message = "Price can have at most 8 integer digits and 2 decimals")
        BigDecimal price,

        @Size(max = 80, message = "Brand must not exceed 80 characters")
        String brand,

        @NotNull(message = "Category ID is required")
        Long categoryId,

        @NotNull(message = "Stock is required")
        @Min(value = 0, message = "Stock must be non-negative")
        Integer stock,

        @Size(max = 500, message = "Image URL must not exceed 500 characters")
        @Pattern(regexp = "^https?://.*", message = "Image URL must start with http:// or https://")
        String imageUrl
) {
    public ProductRequest {
        name = name != null ? name.trim() : null;
        description = (description != null && !description.isBlank()) ? description.trim() : null;
        brand = (brand != null && !brand.isBlank()) ? brand.trim() : null;
        imageUrl = (imageUrl != null && !imageUrl.isBlank()) ? imageUrl.trim() : null;
    }
}
