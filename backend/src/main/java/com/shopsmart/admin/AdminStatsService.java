package com.shopsmart.admin;

import com.shopsmart.admin.dto.AdminStats;
import com.shopsmart.admin.dto.DailySalesSummary;
import com.shopsmart.admin.dto.LowStockProductSummary;
import com.shopsmart.admin.dto.TopProductSummary;
import com.shopsmart.order.OrderRepository;
import com.shopsmart.order.OrderStatus;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminStatsService {

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;

    @Value("${shopsmart.admin.low-stock-threshold:5}")
    private int lowStockThreshold;

    public void setLowStockThreshold(int lowStockThreshold) {
        this.lowStockThreshold = lowStockThreshold;
    }

    public int getLowStockThreshold() {
        return this.lowStockThreshold;
    }

    public AdminStats getStats() {
        // 1. Total users
        long totalUsers = userRepository.count();

        // 2. Orders by status, total orders, total revenue
        List<Object[]> statusRows = orderRepository.aggregateOrderStatusStats();
        Map<String, Long> ordersByStatus = new LinkedHashMap<>();
        for (OrderStatus status : OrderStatus.values()) {
            ordersByStatus.put(status.name(), 0L);
        }
        long totalOrders = 0L;
        BigDecimal totalRevenue = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        for (Object[] row : statusRows) {
            OrderStatus status = row[0] instanceof OrderStatus os ? os : OrderStatus.valueOf(row[0].toString());
            long count = ((Number) row[1]).longValue();
            BigDecimal amount = row[2] != null ? new BigDecimal(row[2].toString()) : BigDecimal.ZERO;

            ordersByStatus.put(status.name(), count);
            totalOrders += count;
            if (status != OrderStatus.CANCELLED) {
                totalRevenue = totalRevenue.add(amount);
            }
        }
        totalRevenue = totalRevenue.setScale(2, RoundingMode.HALF_UP);

        // 3. Low stock count
        long lowStockCount = productRepository.countLowStockProducts(lowStockThreshold);

        // 4. Top products (top 5 ACTIVE products by purchase_count desc, id asc)
        List<TopProductSummary> topProducts = productRepository.findTopProducts(PageRequest.of(0, 5));

        // 5. Low stock products (up to 10 ACTIVE products with stock <= threshold ordered by stock asc, id asc)
        List<LowStockProductSummary> lowStockProducts = productRepository.findLowStockProducts(
                lowStockThreshold,
                PageRequest.of(0, 10)
        );

        // 6. Sales last 7 calendar days in UTC including today (oldest first)
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);
        Instant startInstant = todayUtc.minusDays(6).atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant endInstant = todayUtc.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();

        List<Object[]> salesRows = orderRepository.aggregateSalesLast7Days(startInstant, endInstant);
        Map<String, Object[]> salesMap = new HashMap<>();
        for (Object[] row : salesRows) {
            salesMap.put(row[0].toString(), row);
        }

        List<DailySalesSummary> salesLast7Days = new ArrayList<>(7);
        for (int i = 6; i >= 0; i--) {
            LocalDate day = todayUtc.minusDays(i);
            String dayStr = day.toString();
            Object[] row = salesMap.get(dayStr);
            if (row != null) {
                long orderCount = ((Number) row[1]).longValue();
                BigDecimal dayRevenue = new BigDecimal(row[2].toString()).setScale(2, RoundingMode.HALF_UP);
                salesLast7Days.add(new DailySalesSummary(dayStr, orderCount, dayRevenue));
            } else {
                salesLast7Days.add(new DailySalesSummary(dayStr, 0L, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)));
            }
        }

        return new AdminStats(
                totalUsers,
                totalOrders,
                totalRevenue,
                lowStockThreshold,
                lowStockCount,
                ordersByStatus,
                topProducts,
                lowStockProducts,
                salesLast7Days
        );
    }
}
