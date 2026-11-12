package com.shopsmart.order;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PlaceOrderRequest(
        @NotNull(message = "Payment method is required")
        @Pattern(regexp = "^(COD|DUMMY_CARD)$", message = "Payment method must be COD or DUMMY_CARD")
        String paymentMethod,

        @NotBlank(message = "Shipping name is required")
        @Size(max = 100, message = "Shipping name must not exceed 100 characters")
        String shippingName,

        @NotBlank(message = "Shipping phone is required")
        @Pattern(regexp = "^\\+?(?:[\\s-]*\\d){7,15}[\\s-]*$", message = "Shipping phone must be 7 to 15 digits (optional leading +, spaces and hyphens allowed)")
        @Size(max = 20, message = "Shipping phone must not exceed 20 characters")
        String shippingPhone,

        @NotBlank(message = "Shipping address is required")
        @Size(min = 10, max = 400, message = "Shipping address must be between 10 and 400 characters")
        String shippingAddress
) {
}
