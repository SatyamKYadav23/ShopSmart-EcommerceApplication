package com.shopsmart.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderDetail(
        Long id,
        OrderStatus status,
        BigDecimal totalAmount,
        int itemCount,
        Instant createdAt,
        PaymentMethod paymentMethod,
        String shippingName,
        String shippingPhone,
        String shippingAddress,
        List<OrderItemDto> items
) {
}
