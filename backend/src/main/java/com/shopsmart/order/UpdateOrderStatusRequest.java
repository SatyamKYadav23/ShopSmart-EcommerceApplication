package com.shopsmart.order;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record UpdateOrderStatusRequest(
        @NotNull(message = "Status is required")
        @Pattern(regexp = "^(PLACED|SHIPPED|DELIVERED|CANCELLED)$", message = "Status must be one of: PLACED, SHIPPED, DELIVERED, CANCELLED")
        String status
) {
}
