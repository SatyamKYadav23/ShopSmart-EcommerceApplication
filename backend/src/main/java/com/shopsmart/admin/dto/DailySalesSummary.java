package com.shopsmart.admin.dto;

import java.math.BigDecimal;

public record DailySalesSummary(
        String date,
        long orderCount,
        BigDecimal revenue
) {
}
