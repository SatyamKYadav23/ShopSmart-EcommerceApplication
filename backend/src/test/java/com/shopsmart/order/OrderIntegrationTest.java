package com.shopsmart.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.event.EventType;
import com.shopsmart.event.UserEvent;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class OrderIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private CartItemRepository cartItemRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserEventRepository userEventRepository;

    @Autowired
    private JwtService jwtService;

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
                .description("Description for " + name)
                .price(price.setScale(2, RoundingMode.HALF_UP))
                .stock(stock)
                .purchaseCount(purchaseCount)
                .viewCount(10)
                .avgRating(new BigDecimal("4.50"))
                .ratingCount(12)
                .brand("OrderTestBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
    }

    private PlaceOrderRequest validOrderRequest(String paymentMethod) {
        return new PlaceOrderRequest(
                paymentMethod,
                "Demo Customer",
                "+1 555-123-4567",
                "123 Main Street, Suite 400, Springfield"
        );
    }

    @Test
    @DisplayName("POST /api/orders with invalid paymentMethod returns 400 with fieldErrors")
    void placeOrder_withInvalidPaymentMethod_returns400() throws Exception {
        Map<String, Object> body = Map.of(
                "paymentMethod", "BITCOIN",
                "shippingName", "Demo Customer",
                "shippingPhone", "+1 555-123-4567",
                "shippingAddress", "123 Main Street, Suite 400, Springfield"
        );

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("paymentMethod")));
    }

    @Test
    @DisplayName("POST /api/orders with blank shippingName returns 400 with fieldErrors")
    void placeOrder_withBlankShippingName_returns400() throws Exception {
        Map<String, Object> body = Map.of(
                "paymentMethod", "COD",
                "shippingName", "   ",
                "shippingPhone", "+1 555-123-4567",
                "shippingAddress", "123 Main Street, Suite 400, Springfield"
        );

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("shippingName")));
    }

    @Test
    @DisplayName("POST /api/orders with invalid shippingPhone returns 400 with fieldErrors")
    void placeOrder_withInvalidShippingPhone_returns400() throws Exception {
        Map<String, Object> body = Map.of(
                "paymentMethod", "COD",
                "shippingName", "Demo Customer",
                "shippingPhone", "invalid-phone",
                "shippingAddress", "123 Main Street, Suite 400, Springfield"
        );

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("shippingPhone")));
    }

    @Test
    @DisplayName("POST /api/orders with short shippingAddress returns 400 with fieldErrors")
    void placeOrder_withShortShippingAddress_returns400() throws Exception {
        Map<String, Object> body = Map.of(
                "paymentMethod", "COD",
                "shippingName", "Demo Customer",
                "shippingPhone", "+1 555-123-4567",
                "shippingAddress", "Too short"
        );

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("shippingAddress")));
    }

    @Test
    @DisplayName("POST /api/orders with empty request body returns 400 with fieldErrors")
    void placeOrder_withMissingFields_returns400() throws Exception {
        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors").isNotEmpty());
    }

    @Test
    @DisplayName("POST /api/orders when cart is empty returns 400 Cart is empty")
    void placeOrder_whenCartIsEmpty_returns400() throws Exception {
        PlaceOrderRequest request = validOrderRequest("COD");

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Cart is empty"));
    }

    @Test
    @DisplayName("POST /api/orders when cart has only inactive products returns 400 Cart is empty")
    void placeOrder_whenCartHasOnlyInactiveProduct_returns400() throws Exception {
        Product inactiveProduct = createProduct("Inactive Widget", new BigDecimal("100.00"), 10, 0, false);
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(inactiveProduct)
                .quantity(1)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Cart is empty"));
    }

    @Test
    @DisplayName("POST /api/orders happy path creates order, snapshots price, updates stock/counters, clears cart, records PURCHASE events")
    void placeOrder_successful_createsOrderAndUpdatesStock() throws Exception {
        Product p1 = createProduct("Active Item Alpha", new BigDecimal("199.99"), 10, 3, true);
        Product p2 = createProduct("Active Item Beta", new BigDecimal("50.00"), 20, 1, true);

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p1)
                .quantity(2)
                .build());

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p2)
                .quantity(3)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.totalAmount").value(549.98))
                .andExpect(jsonPath("$.itemCount").value(5))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.paymentMethod").value("COD"))
                .andExpect(jsonPath("$.shippingName").value("Demo Customer"))
                .andExpect(jsonPath("$.shippingPhone").value("+1 555-123-4567"))
                .andExpect(jsonPath("$.shippingAddress").value("123 Main Street, Suite 400, Springfield"))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].productId").value(p1.getId()))
                .andExpect(jsonPath("$.items[0].name").value("Active Item Alpha"))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.items[0].unitPrice").value(199.99))
                .andExpect(jsonPath("$.items[1].productId").value(p2.getId()))
                .andExpect(jsonPath("$.items[1].name").value("Active Item Beta"))
                .andExpect(jsonPath("$.items[1].quantity").value(3))
                .andExpect(jsonPath("$.items[1].unitPrice").value(50.00));

        // Verify database updates
        Product reloadedP1 = productRepository.findById(p1.getId()).orElseThrow();
        Product reloadedP2 = productRepository.findById(p2.getId()).orElseThrow();
        assertThat(reloadedP1.getStock()).isEqualTo(8);
        assertThat(reloadedP1.getPurchaseCount()).isEqualTo(5);
        assertThat(reloadedP2.getStock()).isEqualTo(17);
        assertThat(reloadedP2.getPurchaseCount()).isEqualTo(4);

        // Verify cart is cleared
        assertThat(cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(demoUser.getId())).isEmpty();

        // Verify PURCHASE events
        List<UserEvent> events = userEventRepository.findByUserIdAndEventType(demoUser.getId(), EventType.PURCHASE);
        assertThat(events).hasSize(2);
        assertThat(events).extracting(e -> e.getProduct().getId())
                .containsExactlyInAnyOrder(p1.getId(), p2.getId());
    }

    @Test
    @DisplayName("POST /api/orders with DUMMY_CARD paymentMethod succeeds")
    void placeOrder_withDummyCardPaymentMethod_succeeds() throws Exception {
        Product p = createProduct("Card Item", new BigDecimal("75.50"), 5, 0, true);
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p)
                .quantity(1)
                .build());

        PlaceOrderRequest request = validOrderRequest("DUMMY_CARD");

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value("DUMMY_CARD"))
                .andExpect(jsonPath("$.totalAmount").value(75.50))
                .andExpect(jsonPath("$.itemCount").value(1));
    }

    @Test
    @DisplayName("POST /api/orders with active and inactive items ignores inactive, orders active, and clears all cart lines")
    void placeOrder_withInactiveProductInCart_ignoresInactiveAndOrdersActive() throws Exception {
        Product activeP = createProduct("Active Item Gamma", new BigDecimal("80.00"), 10, 0, true);
        Product inactiveP = createProduct("Inactive Item Delta", new BigDecimal("40.00"), 10, 0, false);

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(activeP)
                .quantity(1)
                .build());

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(inactiveP)
                .quantity(1)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.itemCount").value(1))
                .andExpect(jsonPath("$.totalAmount").value(80.00))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].productId").value(activeP.getId()));

        // Cart is completely cleared (including the inactive line)
        assertThat(cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(demoUser.getId())).isEmpty();
    }

    @Test
    @DisplayName("GET /api/orders/{id} returns 200 with OrderDetail for own order")
    void getOrder_ownOrder_returns200() throws Exception {
        Product p = createProduct("Get Order Item", new BigDecimal("120.00"), 10, 0, true);
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p)
                .quantity(2)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        String response = mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        OrderDetail created = objectMapper.readValue(response, OrderDetail.class);

        mockMvc.perform(get("/api/orders/" + created.id())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(created.id()))
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.totalAmount").value(240.00))
                .andExpect(jsonPath("$.itemCount").value(2))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].productId").value(p.getId()));
    }

    @Test
    @DisplayName("GET /api/orders/{id} for another user's order returns 404 (isolation)")
    void getOrder_otherUserOrder_returns404() throws Exception {
        Product p = createProduct("Isolation Item", new BigDecimal("90.00"), 10, 0, true);
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p)
                .quantity(1)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        String response = mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        OrderDetail created = objectMapper.readValue(response, OrderDetail.class);

        // Admin calling demoUser's order receives 404
        mockMvc.perform(get("/api/orders/" + created.id())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("GET /api/orders/{id} for non-existent order returns 404")
    void getOrder_nonExistentOrder_returns404() throws Exception {
        mockMvc.perform(get("/api/orders/9999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("Anonymous calls to POST /api/orders and GET /api/orders/{id} return 401")
    void unauthenticatedRequests_return401() throws Exception {
        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validOrderRequest("COD"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/orders/1"))
                .andExpect(status().isUnauthorized());
    }
}
