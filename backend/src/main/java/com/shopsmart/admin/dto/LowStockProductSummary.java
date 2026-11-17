package com.shopsmart.admin.dto;

public record LowStockProductSummary(
        Long productId,
        String name,
        int stock
) {
}
