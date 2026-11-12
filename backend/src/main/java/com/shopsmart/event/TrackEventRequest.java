package com.shopsmart.event;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record TrackEventRequest(
        @NotNull(message = "Product ID is required")
        Long productId,

        @NotNull(message = "Event type is required")
        @Pattern(regexp = "^(VIEW|WISHLIST|CART)$", message = "Event type must be VIEW, WISHLIST, or CART")
        String type
) {
}
