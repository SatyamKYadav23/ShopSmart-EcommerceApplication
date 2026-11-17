package com.shopsmart.admin;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.admin.dto.AdminProductDetail;
import com.shopsmart.admin.dto.AdminStats;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.order.OrderDetail;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductDetail;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import org.junit.jupiter.api.AfterEach;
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

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AdminNonTransactionalTest {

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
    private JwtService jwtService;

    private User adminUser;
    private User demoUser;
    private String adminToken;
    private String demoToken;
    private Category category;

    private Long createdProductId;
    private Long createdOrderId;
    private Long touchedProductId;
    private Integer origStock;
    private Long origPurchaseCount;

    @BeforeEach
    void setUp() {
        adminUser = userRepository.findByEmail("admin@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("admin@shopsmart.com not found"));
        demoUser = userRepository.findByEmail("demo@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("demo@shopsmart.com not found"));

        adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole());
        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());

        category = categoryRepository.findAll().getFirst();

        createdProductId = null;
        createdOrderId = null;
        touchedProductId = null;
        origStock = null;
        origPurchaseCount = null;
    }

    @AfterEach
    void tearDown() {
        if (createdOrderId != null) {
            jdbcTemplate.update("DELETE FROM order_items WHERE order_id = ?", createdOrderId);
            jdbcTemplate.update("DELETE FROM orders WHERE id = ?", createdOrderId);
        }
        if (touchedProductId != null && origStock != null && origPurchaseCount != null) {
            jdbcTemplate.update(
                    "UPDATE products SET stock = ?, purchase_count = ? WHERE id = ?",
                    origStock, origPurchaseCount, touchedProductId
            );
        }
        if (createdProductId != null) {
            jdbcTemplate.update("DELETE FROM products WHERE id = ?", createdProductId);
        }
        if (demoUser != null) {
            jdbcTemplate.update("DELETE FROM user_events WHERE user_id = ?", demoUser.getId());
            jdbcTemplate.update("DELETE FROM cart_items WHERE user_id = ?", demoUser.getId());
        }
    }

    @Test
    @DisplayName("Deactivate through API -> public GET 404 -> restore through admin -> public GET 200")
    void testDeactivateAndRestoreLifecycle() throws Exception {
        Product product = productRepository.save(Product.builder()
                .name("Lifecycle Test Product")
                .description("Desc")
                .price(new BigDecimal("49.99"))
                .brand("BrandLifecycle")
                .category(category)
                .stock(10)
                .active(true)
                .avgRating(BigDecimal.ZERO)
                .build());
        createdProductId = product.getId();

        // 1. Initially public GET returns 200
        mockMvc.perform(get("/api/products/" + createdProductId))
                .andExpect(status().isOk());

        // 2. Deactivate through API (DELETE /api/products/{id})
        mockMvc.perform(delete("/api/products/" + createdProductId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // 3. Public GET now returns 404
        mockMvc.perform(get("/api/products/" + createdProductId))
                .andExpect(status().isNotFound());

        // 4. Restore through admin (POST /api/admin/products/{id}/restore)
        MvcResult restoreResult = mockMvc.perform(post("/api/admin/products/" + createdProductId + "/restore")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();

        AdminProductDetail restored = objectMapper.readValue(
                restoreResult.getResponse().getContentAsString(),
                AdminProductDetail.class
        );
        assertThat(restored.active()).isTrue();

        // 5. Public GET now returns 200 again
        MvcResult publicResult = mockMvc.perform(get("/api/products/" + createdProductId))
                .andExpect(status().isOk())
                .andReturn();

        ProductDetail detail = objectMapper.readValue(
                publicResult.getResponse().getContentAsString(),
                ProductDetail.class
        );
        assertThat(detail.id()).isEqualTo(createdProductId);
        assertThat(detail.name()).isEqualTo("Lifecycle Test Product");
    }

    @Test
    @DisplayName("Stats smoke test: placing order through API, verifying stats change, cancelling, and verifying stats")
    void testStatsSmokeTestOrderLifecycle() throws Exception {
        // Step 1: Read baseline stats
        MvcResult baselineResult = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        AdminStats baselineStats = objectMapper.readValue(
                baselineResult.getResponse().getContentAsString(),
                AdminStats.class
        );

        // Step 2: Choose active product
        Product product = productRepository.findAll().stream()
                .filter(p -> p.isActive() && p.getStock() >= 5)
                .findFirst()
                .orElseThrow();
        touchedProductId = product.getId();
        origStock = product.getStock();
        origPurchaseCount = product.getPurchaseCount();

        // Step 3: Add to cart
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", touchedProductId,
                                "quantity", 1
                        ))))
                .andExpect(status().isOk());

        // Step 4: Place order
        MvcResult orderResult = mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "paymentMethod", "COD",
                                "shippingName", "Demo User",
                                "shippingPhone", "1234567890",
                                "shippingAddress", "123 Main Street"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        OrderDetail createdOrder = objectMapper.readValue(
                orderResult.getResponse().getContentAsString(),
                OrderDetail.class
        );
        createdOrderId = createdOrder.id();
        BigDecimal orderTotal = createdOrder.totalAmount().setScale(2, RoundingMode.HALF_UP);

        // Step 5: Verify stats changed
        MvcResult placedStatsResult = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        AdminStats placedStats = objectMapper.readValue(
                placedStatsResult.getResponse().getContentAsString(),
                AdminStats.class
        );

        assertThat(placedStats.totalOrders()).isEqualTo(baselineStats.totalOrders() + 1);
        assertThat(placedStats.totalRevenue()).isEqualByComparingTo(baselineStats.totalRevenue().add(orderTotal));
        assertThat(placedStats.ordersByStatus().get("PLACED"))
                .isEqualTo(baselineStats.ordersByStatus().get("PLACED") + 1);

        // Step 6: Cancel order via admin endpoint
        mockMvc.perform(put("/api/admin/orders/" + createdOrderId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "CANCELLED"))))
                .andExpect(status().isOk());

        // Step 7: Verify stats after cancellation
        MvcResult cancelledStatsResult = mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        AdminStats cancelledStats = objectMapper.readValue(
                cancelledStatsResult.getResponse().getContentAsString(),
                AdminStats.class
        );

        assertThat(cancelledStats.totalOrders()).isEqualTo(baselineStats.totalOrders() + 1);
        // Revenue should revert to baseline revenue since cancelled order is excluded
        assertThat(cancelledStats.totalRevenue()).isEqualByComparingTo(baselineStats.totalRevenue());
        assertThat(cancelledStats.ordersByStatus().get("CANCELLED"))
                .isEqualTo(baselineStats.ordersByStatus().get("CANCELLED") + 1);
        assertThat(cancelledStats.ordersByStatus().get("PLACED"))
                .isEqualTo(baselineStats.ordersByStatus().get("PLACED"));
    }
}
