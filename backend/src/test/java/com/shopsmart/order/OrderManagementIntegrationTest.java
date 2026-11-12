package com.shopsmart.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@Transactional
class OrderManagementIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Autowired
    private CartItemRepository cartItemRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private EntityManager entityManager;

    private User demoUser;
    private User adminUser;
    private String demoToken;
    private String adminToken;
    private Category category;

    @BeforeEach
    void setUp() {
        demoUser = userRepository.findByEmail("demo@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("demo@shopsmart.com not found"));
        adminUser = userRepository.findByEmail("admin@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("admin@shopsmart.com not found"));

        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());
        adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole());

        category = categoryRepository.findAll().getFirst();

        cartItemRepository.deleteByUserId(demoUser.getId());
        cartItemRepository.deleteByUserId(adminUser.getId());
    }

    private Product createProduct(String name, BigDecimal price, int stock, int purchaseCount, boolean active) {
        return productRepository.save(Product.builder()
                .name(name)
                .description("Desc for " + name)
                .price(price.setScale(2, RoundingMode.HALF_UP))
                .stock(stock)
                .purchaseCount(purchaseCount)
                .viewCount(10)
                .avgRating(new BigDecimal("4.50"))
                .ratingCount(12)
                .brand("MgmtTestBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
    }

    private Order placeOrderForUser(User user, String token, Product product, int quantity) throws Exception {
        cartItemRepository.deleteByUserId(user.getId());
        cartItemRepository.save(CartItem.builder()
                .userId(user.getId())
                .product(product)
                .quantity(quantity)
                .build());

        PlaceOrderRequest request = new PlaceOrderRequest(
                "COD",
                user.getName(),
                "+1 555-123-4567",
                "123 Mgmt Street, Suite 200, Metropolis"
        );

        String res = mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        OrderDetail detail = objectMapper.readValue(res, OrderDetail.class);
        return orderRepository.findById(detail.id()).orElseThrow();
    }

    // -------------------------------------------------------------
    // 1. Customer Order History (GET /api/orders)
    // -------------------------------------------------------------

    @Test
    @DisplayName("GET /api/orders returns own orders newest first with item count")
    void getOrders_returnsOwnOrdersOnly_newestFirst() throws Exception {
        Product p1 = createProduct("History Item 1", new BigDecimal("100.00"), 10, 0, true);
        Product p2 = createProduct("History Item 2", new BigDecimal("200.00"), 10, 0, true);

        Order demoOrder1 = placeOrderForUser(demoUser, demoToken, p1, 2);
        Order demoOrder2 = placeOrderForUser(demoUser, demoToken, p2, 3);
        Order adminOrder = placeOrderForUser(adminUser, adminToken, p1, 1);

        mockMvc.perform(get("/api/orders?page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content", hasSize(2)))
                // Newest first
                .andExpect(jsonPath("$.content[0].id").value(demoOrder2.getId()))
                .andExpect(jsonPath("$.content[0].itemCount").value(3))
                .andExpect(jsonPath("$.content[0].totalAmount").value(600.00))
                .andExpect(jsonPath("$.content[1].id").value(demoOrder1.getId()))
                .andExpect(jsonPath("$.content[1].itemCount").value(2))
                .andExpect(jsonPath("$.content[1].totalAmount").value(200.00));

        // Verify admin order is not listed for demoUser
        mockMvc.perform(get("/api/orders?page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(adminOrder.getId().intValue()))));
    }

    @Test
    @DisplayName("GET /api/orders pagination returns correct slices")
    void getOrders_pagination_works() throws Exception {
        Product p = createProduct("Paged Item", new BigDecimal("50.00"), 20, 0, true);
        placeOrderForUser(demoUser, demoToken, p, 1);
        placeOrderForUser(demoUser, demoToken, p, 1);
        placeOrderForUser(demoUser, demoToken, p, 1);

        // Page 0, size 2
        mockMvc.perform(get("/api/orders?page=0&size=2")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.last").value(false));

        // Page 1, size 2
        mockMvc.perform(get("/api/orders?page=1&size=2")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.last").value(true));
    }

    @Test
    @DisplayName("GET /api/orders invalid page or size returns 400")
    void getOrders_validationErrors_return400() throws Exception {
        // page < 0
        mockMvc.perform(get("/api/orders?page=-1&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Page index must not be negative"));

        // size < 1
        mockMvc.perform(get("/api/orders?page=0&size=0")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Page size must be between 1 and 50"));

        // size > 50
        mockMvc.perform(get("/api/orders?page=0&size=51")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Page size must be between 1 and 50"));
    }

    // -------------------------------------------------------------
    // 2. Customer Order Cancellation (POST /api/orders/{id}/cancel)
    // -------------------------------------------------------------

    @Test
    @DisplayName("POST /api/orders/{id}/cancel cancels PLACED order and restores stock/purchaseCount")
    void cancelOrder_ownPlacedOrder_succeeds_restoresStockAndPurchaseCount() throws Exception {
        Product p = createProduct("Cancelable Item", new BigDecimal("100.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 3);

        // Verify stock decremented and purchase count incremented after order
        Product afterOrder = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterOrder.getStock()).isEqualTo(7);
        assertThat(afterOrder.getPurchaseCount()).isEqualTo(3);

        // Cancel order
        mockMvc.perform(post("/api/orders/" + order.getId() + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(order.getId()))
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        // Verify DB updates
        Product afterCancel = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterCancel.getStock()).isEqualTo(10);
        assertThat(afterCancel.getPurchaseCount()).isEqualTo(0);

        Order reloadedOrder = orderRepository.findById(order.getId()).orElseThrow();
        assertThat(reloadedOrder.getStatus()).isEqualTo(OrderStatus.CANCELLED);
    }

    @Test
    @DisplayName("POST /api/orders/{id}/cancel when already cancelled returns 409")
    void cancelOrder_secondCancel_returns409() throws Exception {
        Product p = createProduct("Double Cancel Item", new BigDecimal("80.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 2);

        // First cancel: 200
        mockMvc.perform(post("/api/orders/" + order.getId() + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk());

        // Second cancel: 409
        mockMvc.perform(post("/api/orders/" + order.getId() + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Order can no longer be cancelled"));
    }

    @Test
    @DisplayName("POST /api/orders/{id}/cancel on another user's order returns 404")
    void cancelOrder_otherUsersOrder_returns404() throws Exception {
        Product p = createProduct("Other User Item", new BigDecimal("70.00"), 10, 0, true);
        Order adminOrder = placeOrderForUser(adminUser, adminToken, p, 1);

        // Demo user attempting to cancel admin's order gets 404
        mockMvc.perform(post("/api/orders/" + adminOrder.getId() + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("POST /api/orders/{id}/cancel on SHIPPED order returns 409")
    void cancelOrder_shippedOrder_returns409() throws Exception {
        Product p = createProduct("Shipped Item", new BigDecimal("90.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 1);

        // Admin updates status to SHIPPED
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isOk());

        // Demo user tries to cancel -> 409
        mockMvc.perform(post("/api/orders/" + order.getId() + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Order can no longer be cancelled"));
    }

    @Test
    @DisplayName("POST /api/orders/{id}/cancel without token returns 401")
    void cancelOrder_anonymous_returns401() throws Exception {
        mockMvc.perform(post("/api/orders/1/cancel"))
                .andExpect(status().isUnauthorized());
    }

    // -------------------------------------------------------------
    // 3. Admin Orders List (GET /api/admin/orders)
    // -------------------------------------------------------------

    @Test
    @DisplayName("GET /api/admin/orders returns all users' orders with customerName and customerEmail")
    void adminGetOrders_seesAllUsersOrders_withCustomerNameAndEmail() throws Exception {
        Product p = createProduct("Admin List Item", new BigDecimal("120.00"), 10, 0, true);
        placeOrderForUser(demoUser, demoToken, p, 2);
        placeOrderForUser(adminUser, adminToken, p, 1);

        mockMvc.perform(get("/api/admin/orders?page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(2))))
                .andExpect(jsonPath("$.content[*].customerName").value(hasItem(demoUser.getName())))
                .andExpect(jsonPath("$.content[*].customerEmail").value(hasItem(demoUser.getEmail())))
                .andExpect(jsonPath("$.content[*].customerName").value(hasItem(adminUser.getName())))
                .andExpect(jsonPath("$.content[*].customerEmail").value(hasItem(adminUser.getEmail())));
    }

    @Test
    @DisplayName("GET /api/admin/orders filters by status")
    void adminGetOrders_statusFilter_works() throws Exception {
        Product p = createProduct("Filter Item", new BigDecimal("110.00"), 10, 0, true);
        Order placedOrder = placeOrderForUser(demoUser, demoToken, p, 1);
        Order shippedOrder = placeOrderForUser(adminUser, adminToken, p, 1);

        mockMvc.perform(put("/api/admin/orders/" + shippedOrder.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isOk());

        // Filter SHIPPED
        mockMvc.perform(get("/api/admin/orders?status=SHIPPED&page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id").value(hasItem(shippedOrder.getId().intValue())))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(placedOrder.getId().intValue()))));

        // Filter PLACED
        mockMvc.perform(get("/api/admin/orders?status=PLACED&page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id").value(hasItem(placedOrder.getId().intValue())))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(shippedOrder.getId().intValue()))));
    }

    @Test
    @DisplayName("GET /api/admin/orders with unknown status returns 400")
    void adminGetOrders_unknownStatus_returns400() throws Exception {
        mockMvc.perform(get("/api/admin/orders?status=INVALID_STATUS")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Invalid status: INVALID_STATUS"));
    }

    @Test
    @DisplayName("GET /api/admin/orders called by non-admin returns 403")
    void adminGetOrders_customerForbidden_returns403() throws Exception {
        mockMvc.perform(get("/api/admin/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/admin/orders anonymous returns 401")
    void adminGetOrders_anonymous_returns401() throws Exception {
        mockMvc.perform(get("/api/admin/orders"))
                .andExpect(status().isUnauthorized());
    }

    // -------------------------------------------------------------
    // 4. Admin Order Detail (GET /api/admin/orders/{id})
    // -------------------------------------------------------------

    @Test
    @DisplayName("GET /api/admin/orders/{id} returns 200 for any user's order")
    void adminGetOrder_existing_returns200() throws Exception {
        Product p = createProduct("Admin Detail Item", new BigDecimal("130.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 1);

        mockMvc.perform(get("/api/admin/orders/" + order.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(order.getId()))
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.items", hasSize(1)));
    }

    @Test
    @DisplayName("GET /api/admin/orders/{id} missing returns 404")
    void adminGetOrder_missing_returns404() throws Exception {
        mockMvc.perform(get("/api/admin/orders/9999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("GET /api/admin/orders/{id} by customer returns 403")
    void adminGetOrder_customerForbidden_returns403() throws Exception {
        mockMvc.perform(get("/api/admin/orders/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isForbidden());
    }

    // -------------------------------------------------------------
    // 5. Admin Status Transitions (PUT /api/admin/orders/{id}/status)
    // -------------------------------------------------------------

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status transitions PLACED -> SHIPPED -> DELIVERED")
    void adminUpdateStatus_placedToShippedToDelivered_succeeds() throws Exception {
        Product p = createProduct("Transition Item", new BigDecimal("95.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 1);

        // PLACED -> SHIPPED
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SHIPPED"));

        // SHIPPED -> DELIVERED
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("DELIVERED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELIVERED"));
    }

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status DELIVERED -> SHIPPED returns 409")
    void adminUpdateStatus_deliveredToShipped_returns409() throws Exception {
        Product p = createProduct("Illegal Transition Item", new BigDecimal("95.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 1);

        // PLACED -> SHIPPED -> DELIVERED
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("DELIVERED"))))
                .andExpect(status().isOk());

        // DELIVERED -> SHIPPED (invalid!)
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Invalid status transition from DELIVERED to SHIPPED"));
    }

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status setting same status returns 409")
    void adminUpdateStatus_sameStatus_returns409() throws Exception {
        Product p = createProduct("Same Status Item", new BigDecimal("85.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 1);

        // PLACED -> PLACED (invalid!)
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("PLACED"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Invalid status transition from PLACED to PLACED"));
    }

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status PLACED -> CANCELLED restores stock")
    void adminUpdateStatus_placedToCancelled_restoresStock() throws Exception {
        Product p = createProduct("Admin Cancel Item", new BigDecimal("60.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 2);

        // Verify stock after placement
        assertThat(productRepository.findById(p.getId()).orElseThrow().getStock()).isEqualTo(8);

        // Admin cancels: PLACED -> CANCELLED
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("CANCELLED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        // Verify stock and purchase count restored
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getStock()).isEqualTo(10);
        assertThat(reloaded.getPurchaseCount()).isEqualTo(0);
    }

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status with bad status value returns 400")
    void adminUpdateStatus_badStatusValue_returns400() throws Exception {
        Product p = createProduct("Bad Status Item", new BigDecimal("60.00"), 10, 0, true);
        Order order = placeOrderForUser(demoUser, demoToken, p, 1);

        Map<String, Object> body = Map.of("status", "BOGUS_STATUS");
        mockMvc.perform(put("/api/admin/orders/" + order.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status on missing order returns 404")
    void adminUpdateStatus_missingOrder_returns404() throws Exception {
        mockMvc.perform(put("/api/admin/orders/9999999/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("PUT /api/admin/orders/{id}/status by customer returns 403")
    void adminUpdateStatus_customerForbidden_returns403() throws Exception {
        mockMvc.perform(put("/api/admin/orders/1/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOrderStatusRequest("SHIPPED"))))
                .andExpect(status().isForbidden());
    }

    // -------------------------------------------------------------
    // 6. N+1 Query Count Test (Item 5)
    // -------------------------------------------------------------

    @Test
    @DisplayName("N+1 guard: listing one page of 10 orders runs at most 3 SQL statements (count + page + item totals)")
    void listOrders_runsAtMostThreeQueries() throws Exception {
        Product p = createProduct("NPlusOne Item", new BigDecimal("30.00"), 100, 0, true);
        for (int i = 0; i < 10; i++) {
            placeOrderForUser(demoUser, demoToken, p, 1);
        }

        entityManager.flush();
        entityManager.clear();

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics stats = sessionFactory.getStatistics();
        stats.setStatisticsEnabled(true);
        stats.clear();

        mockMvc.perform(get("/api/orders?page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(10)));

        long executedStatements = stats.getPrepareStatementCount();
        assertThat(executedStatements)
                .as("Listing a page of 10 orders should execute at most 3 queries: count + page + item totals")
                .isLessThanOrEqualTo(3L);
    }
}
