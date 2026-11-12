package com.shopsmart.order;

import java.math.BigDecimal;

public record OrderItemDto(
        Long productId,
        String name,
        String imageUrl,
        int quantity,
        BigDecimal unitPrice
) {
}
