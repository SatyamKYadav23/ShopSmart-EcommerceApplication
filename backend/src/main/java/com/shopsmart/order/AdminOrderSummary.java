package com.shopsmart.order;

import java.math.BigDecimal;
import java.time.Instant;

public record AdminOrderSummary(
        Long id,
        OrderStatus status,
        BigDecimal totalAmount,
        int itemCount,
        Instant createdAt,
        String customerName,
        String customerEmail
) {
}
