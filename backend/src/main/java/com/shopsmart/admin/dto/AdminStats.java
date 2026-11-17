package com.shopsmart.admin.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record AdminStats(
        long totalUsers,
        long totalOrders,
        BigDecimal totalRevenue,
        int lowStockThreshold,
        long lowStockCount,
        Map<String, Long> ordersByStatus,
        List<TopProductSummary> topProducts,
        List<LowStockProductSummary> lowStockProducts,
        List<DailySalesSummary> salesLast7Days
) {
}
