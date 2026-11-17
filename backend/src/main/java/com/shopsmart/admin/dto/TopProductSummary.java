package com.shopsmart.admin.dto;

public record TopProductSummary(
        Long productId,
        String name,
        String imageUrl,
        long purchaseCount
) {
}
