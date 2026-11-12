package com.shopsmart.order;

import java.math.BigDecimal;
import java.time.Instant;

public record OrderSummary(
        Long id,
        OrderStatus status,
        BigDecimal totalAmount,
        int itemCount,
        Instant createdAt
) {
}
