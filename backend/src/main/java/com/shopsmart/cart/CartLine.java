package com.shopsmart.cart;

import com.shopsmart.product.ProductSummary;

import java.math.BigDecimal;

public record CartLine(
        Long id,
        ProductSummary product,
        int quantity,
        BigDecimal lineTotal
) {
}
