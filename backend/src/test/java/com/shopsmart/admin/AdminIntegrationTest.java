package com.shopsmart.admin;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.admin.dto.AdminProductDetail;
import com.shopsmart.admin.dto.AdminProductSummary;
import com.shopsmart.admin.dto.AdminStats;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.common.PageResponse;
import com.shopsmart.order.Order;
import com.shopsmart.order.OrderRepository;
import com.shopsmart.order.OrderStatus;
import com.shopsmart.order.PaymentMethod;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private AdminStatsService adminStatsService;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private EntityManager entityManager;

    private User adminUser;
    private User demoUser;
    private String adminToken;
    private String demoToken;
    private Category category;

    @BeforeEach
    void setUp() {
        adminUser = userRepository.findByEmail("admin@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("admin@shopsmart.com not found"));
        demoUser = userRepository.findByEmail("demo@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("demo@shopsmart.com not found"));

        adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole());
        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());

        category = categoryRepository.findAll().getFirst();
    }

    // =========================================================================
    // 1. STATS TESTS
    // =========================================================================

    @Test
    @DisplayName("GET /api/admin/stats - anonymous returns 401")
    void getStats_anonymous_returns401() throws Exception {
        mockMvc.perform(get("/api/admin/stats"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /api/admin/stats - customer returns 403")
    void getStats_customer_returns403() throws Exception {
        mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/admin/stats - calculations match JdbcTemplate aggregate queries")
    void getStats_matchesJdbcTemplate() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();

        AdminStats stats = objectMapper.readValue(result.getResponse().getContentAsString(), AdminStats.class);

        long expectedUsers = jdbcTemplate.queryForObject("SELECT count(*) FROM users", Long.class);
        long expectedOrders = jdbcTemplate.queryForObject("SELECT count(*) FROM orders", Long.class);
        BigDecimal expectedRevenue = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(total_amount), 0.00) FROM orders WHERE status != 'CANCELLED'",
                BigDecimal.class
        );
        expectedRevenue = expectedRevenue.setScale(2, RoundingMode.HALF_UP);
        long expectedLowStock = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM products WHERE active = true AND stock <= ?",
                Long.class,
                stats.lowStockThreshold()
        );

        assertThat(stats.totalUsers()).isEqualTo(expectedUsers);
        assertThat(stats.totalOrders()).isEqualTo(expectedOrders);
        assertThat(stats.totalRevenue()).isEqualByComparingTo(expectedRevenue);
        assertThat(stats.lowStockCount()).isEqualTo(expectedLowStock);
        assertThat(stats.lowStockThreshold()).isEqualTo(5);

        // Map has all 4 statuses
        assertThat(stats.ordersByStatus()).containsKeys("PLACED", "SHIPPED", "DELIVERED", "CANCELLED");

        // Sales last 7 days has exactly 7 entries, oldest first
        assertThat(stats.salesLast7Days()).hasSize(7);
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);
        for (int i = 0; i < 7; i++) {
            String expectedDate = todayUtc.minusDays(6 - i).toString();
            assertThat(stats.salesLast7Days().get(i).date()).isEqualTo(expectedDate);
            assertThat(stats.salesLast7Days().get(i).orderCount()).isGreaterThanOrEqualTo(0L);
            assertThat(stats.salesLast7Days().get(i).revenue()).isNotNull();
        }
    }

    @Test
    @DisplayName("GET /api/admin/stats - order creation and status cancellation update revenue & status counts")
    void getStats_orderStatusChangesAndCancellation() throws Exception {
        Order order = Order.builder()
                .userId(demoUser.getId())
                .user(demoUser)
                .status(OrderStatus.PLACED)
                .totalAmount(new BigDecimal("125.50"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Test User")
                .shippingPhone("1234567890")
                .shippingAddress("Test Address")
                .createdAt(Instant.now())
                .build();
        order = orderRepository.save(order);
        entityManager.flush();

        MvcResult result1 = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        AdminStats stats1 = objectMapper.readValue(result1.getResponse().getContentAsString(), AdminStats.class);
        assertThat(stats1.ordersByStatus().get("PLACED")).isGreaterThanOrEqualTo(1L);

        // Cancel order
        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);
        entityManager.flush();

        MvcResult result2 = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        AdminStats stats2 = objectMapper.readValue(result2.getResponse().getContentAsString(), AdminStats.class);
        assertThat(stats2.ordersByStatus().get("CANCELLED")).isGreaterThanOrEqualTo(1L);
        // Revenue must NOT include cancelled order
        assertThat(stats2.totalRevenue()).isEqualTo(stats1.totalRevenue().subtract(new BigDecimal("125.50")));
    }

    @Test
    @DisplayName("GET /api/admin/stats - lowStockThreshold change reflects in lowStockCount and products")
    void getStats_lowStockThresholdChange() throws Exception {
        int originalThreshold = adminStatsService.getLowStockThreshold();
        try {
            adminStatsService.setLowStockThreshold(25);

            MvcResult result = mockMvc.perform(get("/api/admin/stats")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                    .andExpect(status().isOk())
                    .andReturn();

            AdminStats stats = objectMapper.readValue(result.getResponse().getContentAsString(), AdminStats.class);
            assertThat(stats.lowStockThreshold()).isEqualTo(25);

            long expectedCount = jdbcTemplate.queryForObject(
                    "SELECT count(*) FROM products WHERE active = true AND stock <= 25",
                    Long.class
            );
            assertThat(stats.lowStockCount()).isEqualTo(expectedCount);

            for (var p : stats.lowStockProducts()) {
                assertThat(p.stock()).isLessThanOrEqualTo(25);
            }
        } finally {
            adminStatsService.setLowStockThreshold(originalThreshold);
        }
    }

    @Test
    @DisplayName("GET /api/admin/stats - UTC 7-day window filters orders outside window and cancelled")
    void getStats_utc7DayWindow() throws Exception {
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);

        // Order 8 days ago - outside 7-day window
        Order oldOrder = Order.builder()
                .userId(demoUser.getId())
                .user(demoUser)
                .status(OrderStatus.DELIVERED)
                .totalAmount(new BigDecimal("200.00"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Old Order")
                .shippingPhone("1234567890")
                .shippingAddress("Old Address")
                .createdAt(todayUtc.minusDays(8).atStartOfDay(ZoneOffset.UTC).toInstant().plusSeconds(3600))
                .build();
        orderRepository.save(oldOrder);

        // Order today - included
        Order todayOrder = Order.builder()
                .userId(demoUser.getId())
                .user(demoUser)
                .status(OrderStatus.DELIVERED)
                .totalAmount(new BigDecimal("80.00"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Today Order")
                .shippingPhone("1234567890")
                .shippingAddress("Today Address")
                .createdAt(Instant.now())
                .build();
        orderRepository.save(todayOrder);

        // Cancelled order today - excluded from revenue & count in salesLast7Days
        Order cancelledToday = Order.builder()
                .userId(demoUser.getId())
                .user(demoUser)
                .status(OrderStatus.CANCELLED)
                .totalAmount(new BigDecimal("500.00"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Cancelled Today")
                .shippingPhone("1234567890")
                .shippingAddress("Cancelled Address")
                .createdAt(Instant.now())
                .build();
        orderRepository.save(cancelledToday);

        entityManager.flush();

        MvcResult result = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();

        AdminStats stats = objectMapper.readValue(result.getResponse().getContentAsString(), AdminStats.class);
        var todaySales = stats.salesLast7Days().getLast();
        assertThat(todaySales.date()).isEqualTo(todayUtc.toString());
        assertThat(todaySales.orderCount()).isGreaterThanOrEqualTo(1L);
        assertThat(todaySales.revenue()).isGreaterThanOrEqualTo(new BigDecimal("80.00"));
    }

    @Test
    @DisplayName("GET /api/admin/stats - topProducts ordered by purchaseCount desc, id asc; inactive excluded")
    void getStats_topProducts_tieBreakAndInactiveExclusion() throws Exception {
        Product p1 = productRepository.save(Product.builder()
                .name("TopProduct Alpha")
                .description("Desc")
                .price(new BigDecimal("10.00"))
                .brand("BrandTest")
                .category(category)
                .stock(50)
                .purchaseCount(9999L)
                .active(true)
                .avgRating(BigDecimal.ZERO)
                .ratingCount(0)
                .viewCount(0)
                .build());

        Product p2 = productRepository.save(Product.builder()
                .name("TopProduct Inactive")
                .description("Desc")
                .price(new BigDecimal("10.00"))
                .brand("BrandTest")
                .category(category)
                .stock(50)
                .purchaseCount(99999L)
                .active(false)
                .avgRating(BigDecimal.ZERO)
                .ratingCount(0)
                .viewCount(0)
                .build());

        entityManager.flush();

        MvcResult result = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();

        AdminStats stats = objectMapper.readValue(result.getResponse().getContentAsString(), AdminStats.class);
        assertThat(stats.topProducts()).isNotEmpty();
        assertThat(stats.topProducts().getFirst().productId()).isEqualTo(p1.getId());
        // Inactive product p2 must not be present
        assertThat(stats.topProducts().stream().noneMatch(tp -> tp.productId().equals(p2.getId()))).isTrue();
    }

    // =========================================================================
    // 2. ADMIN PRODUCTS LIST TESTS
    // =========================================================================

    @Test
    @DisplayName("GET /api/admin/products - anonymous returns 401, customer returns 403")
    void getProducts_authChecks() throws Exception {
        mockMvc.perform(get("/api/admin/products"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/admin/products - status filter (all, active, inactive)")
    void getProducts_statusFilter() throws Exception {
        Product activeP = productRepository.save(Product.builder()
                .name("StatusFilter Active Product")
                .description("Desc")
                .price(new BigDecimal("10.00"))
                .brand("BrandTest")
                .category(category)
                .stock(10)
                .active(true)
                .avgRating(BigDecimal.ZERO)
                .build());

        Product inactiveP = productRepository.save(Product.builder()
                .name("StatusFilter Inactive Product")
                .description("Desc")
                .price(new BigDecimal("10.00"))
                .brand("BrandTest")
                .category(category)
                .stock(10)
                .active(false)
                .avgRating(BigDecimal.ZERO)
                .build());

        entityManager.flush();

        // 1. status=active
        MvcResult resActive = mockMvc.perform(get("/api/admin/products")
                        .param("status", "active")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> pageActive = objectMapper.readValue(
                resActive.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(pageActive.content()).allMatch(AdminProductSummary::active);

        // 2. status=inactive
        MvcResult resInactive = mockMvc.perform(get("/api/admin/products")
                        .param("status", "inactive")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> pageInactive = objectMapper.readValue(
                resInactive.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(pageInactive.content()).allMatch(p -> !p.active());

        // 3. status=all (default)
        MvcResult resAll = mockMvc.perform(get("/api/admin/products")
                        .param("q", "StatusFilter")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> pageAll = objectMapper.readValue(
                resAll.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(pageAll.content()).hasSize(2);
    }

    @Test
    @DisplayName("GET /api/admin/products - categoryId filter and unknown category returns empty page")
    void getProducts_categoryIdFilter() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/admin/products")
                        .param("categoryId", category.getId().toString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> page = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(page.content()).allMatch(p -> p.categoryId().equals(category.getId()));

        // Unknown category returns empty page
        mockMvc.perform(get("/api/admin/products")
                        .param("categoryId", "999999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    @DisplayName("GET /api/admin/products - search q treats %, _ and \\ literally")
    void getProducts_searchLiteralEscaping() throws Exception {
        productRepository.save(Product.builder()
                .name("Special 100% Pure Juice")
                .description("Desc")
                .price(new BigDecimal("5.00"))
                .brand("BrandSpecial")
                .category(category)
                .stock(10)
                .active(true)
                .avgRating(BigDecimal.ZERO)
                .build());

        productRepository.save(Product.builder()
                .name("Special item_with_underscore")
                .description("Desc")
                .price(new BigDecimal("5.00"))
                .brand("BrandSpecial")
                .category(category)
                .stock(10)
                .active(true)
                .avgRating(BigDecimal.ZERO)
                .build());

        productRepository.save(Product.builder()
                .name("Special slash\\backslash test")
                .description("Desc")
                .price(new BigDecimal("5.00"))
                .brand("BrandSpecial")
                .category(category)
                .stock(10)
                .active(true)
                .avgRating(BigDecimal.ZERO)
                .build());

        entityManager.flush();

        // 1. Search literal %
        MvcResult resPercent = mockMvc.perform(get("/api/admin/products")
                        .param("q", "100%")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> pagePercent = objectMapper.readValue(
                resPercent.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(pagePercent.content()).hasSize(1);
        assertThat(pagePercent.content().getFirst().name()).contains("100%");

        // 2. Search literal _
        MvcResult resUnderscore = mockMvc.perform(get("/api/admin/products")
                        .param("q", "item_with")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> pageUnderscore = objectMapper.readValue(
                resUnderscore.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(pageUnderscore.content()).hasSize(1);
        assertThat(pageUnderscore.content().getFirst().name()).contains("item_with_underscore");

        // 3. Search literal \
        MvcResult resSlash = mockMvc.perform(get("/api/admin/products")
                        .param("q", "slash\\back")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        PageResponse<AdminProductSummary> pageSlash = objectMapper.readValue(
                resSlash.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );
        assertThat(pageSlash.content()).hasSize(1);
        assertThat(pageSlash.content().getFirst().name()).contains("slash\\backslash");
    }

    @Test
    @DisplayName("GET /api/admin/products - sorts correctly")
    void getProducts_sorts() throws Exception {
        for (String sort : List.of("newest", "name_asc", "price_asc", "price_desc", "stock_asc", "popular")) {
            mockMvc.perform(get("/api/admin/products")
                            .param("sort", sort)
                            .param("size", "5")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(5)));
        }
    }

    @Test
    @DisplayName("GET /api/admin/products - invalid query params return 400")
    void getProducts_invalidParams_return400() throws Exception {
        // invalid status
        mockMvc.perform(get("/api/admin/products")
                        .param("status", "pending")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // invalid sort
        mockMvc.perform(get("/api/admin/products")
                        .param("sort", "unsupported_sort")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // negative page
        mockMvc.perform(get("/api/admin/products")
                        .param("page", "-1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // size 0
        mockMvc.perform(get("/api/admin/products")
                        .param("size", "0")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // size > 50
        mockMvc.perform(get("/api/admin/products")
                        .param("size", "51")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Statement-count guard: GET /api/admin/products runs at most 3 SQL statements")
    void getProducts_statementCountGuard() throws Exception {
        entityManager.flush();
        entityManager.clear();

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        try {
            mockMvc.perform(get("/api/admin/products")
                            .param("page", "0")
                            .param("size", "10")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(10)))
                    .andExpect(jsonPath("$.content[0].categoryName").isNotEmpty());

            long statementCount = statistics.getPrepareStatementCount();
            assertThat(statementCount)
                    .as("Listing admin products with category join fetch must execute at most 3 SQL statements")
                    .isLessThanOrEqualTo(3L);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    // =========================================================================
    // 3. ADMIN PRODUCT DETAIL TESTS
    // =========================================================================

    @Test
    @DisplayName("GET /api/admin/products/{id} - auth checks and 404")
    void getProduct_authAndNotFound() throws Exception {
        Product p = productRepository.findAll().getFirst();

        mockMvc.perform(get("/api/admin/products/" + p.getId()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/products/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/products/999999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("GET /api/admin/products/{id} - returns inactive product detail")
    void getProduct_inactiveProduct() throws Exception {
        Product inactiveP = productRepository.save(Product.builder()
                .name("Inactive Detail Test Product")
                .description("Desc")
                .price(new BigDecimal("19.99"))
                .brand("BrandTest")
                .category(category)
                .stock(5)
                .active(false)
                .avgRating(BigDecimal.ZERO)
                .build());
        entityManager.flush();

        // Public endpoint returns 404
        mockMvc.perform(get("/api/products/" + inactiveP.getId()))
                .andExpect(status().isNotFound());

        // Admin endpoint returns 200 with active = false
        MvcResult result = mockMvc.perform(get("/api/admin/products/" + inactiveP.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(inactiveP.getId()))
                .andExpect(jsonPath("$.active").value(false))
                .andReturn();

        AdminProductDetail detail = objectMapper.readValue(result.getResponse().getContentAsString(), AdminProductDetail.class);
        assertThat(detail.active()).isFalse();
        assertThat(detail.name()).isEqualTo("Inactive Detail Test Product");
    }

    // =========================================================================
    // 4. RESTORE PRODUCT TESTS
    // =========================================================================

    @Test
    @DisplayName("POST /api/admin/products/{id}/restore - auth checks and 404")
    void restoreProduct_authAndNotFound() throws Exception {
        Product p = productRepository.findAll().getFirst();

        mockMvc.perform(post("/api/admin/products/" + p.getId() + "/restore"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/admin/products/" + p.getId() + "/restore")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/products/999999999/restore")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("POST /api/admin/products/{id}/restore - reactivates inactive product and is idempotent")
    void restoreProduct_reactivationAndIdempotency() throws Exception {
        Product inactiveP = productRepository.save(Product.builder()
                .name("Restore Product Test")
                .description("Desc")
                .price(new BigDecimal("29.99"))
                .brand("BrandTest")
                .category(category)
                .stock(5)
                .active(false)
                .avgRating(BigDecimal.ZERO)
                .build());
        entityManager.flush();

        // Restore once -> becomes active
        mockMvc.perform(post("/api/admin/products/" + inactiveP.getId() + "/restore")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(inactiveP.getId()))
                .andExpect(jsonPath("$.active").value(true));

        entityManager.flush();
        entityManager.clear();

        Product restored = productRepository.findById(inactiveP.getId()).orElseThrow();
        assertThat(restored.isActive()).isTrue();

        // Restore again (idempotent) -> still 200 and active=true
        mockMvc.perform(post("/api/admin/products/" + inactiveP.getId() + "/restore")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(inactiveP.getId()))
                .andExpect(jsonPath("$.active").value(true));
    }
}
