package com.shopsmart.cart;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CartIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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

        // Ensure clean cart state for both test users
        cartItemRepository.deleteByUserId(demoUser.getId());
        cartItemRepository.deleteByUserId(adminUser.getId());
    }

    private Product createProduct(String name, BigDecimal price, int stock, boolean active) {
        return productRepository.save(Product.builder()
                .name(name)
                .description("Test description for " + name)
                .price(price)
                .brand("TestBrand")
                .category(category)
                .stock(stock)
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/400/400")
                .avgRating(BigDecimal.valueOf(4.00).setScale(2))
                .ratingCount(10)
                .viewCount(50L)
                .purchaseCount(15L)
                .active(active)
                .createdAt(Instant.now())
                .build());
    }

    @Test
    @DisplayName("Empty cart returns items [], subtotal 0.00, itemCount 0")
    void emptyCart_returnsDefaults() throws Exception {
        mockMvc.perform(get("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.subtotal").value(0.00))
                .andExpect(jsonPath("$.itemCount").value(0));
    }

    @Test
    @DisplayName("Adding a product creates a line; adding same product again increments the same line")
    void addProduct_incrementsExistingLine() throws Exception {
        Product p = createProduct("Cart Test Product 1", new BigDecimal("199.99"), 10, true);

        // First add: creates line with qty 2
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p.getId(), 2))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].product.id").value(p.getId()))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.items[0].lineTotal").value(399.98))
                .andExpect(jsonPath("$.subtotal").value(399.98))
                .andExpect(jsonPath("$.itemCount").value(2));

        // Second add: increments existing line to qty 5
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p.getId(), 3))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].product.id").value(p.getId()))
                .andExpect(jsonPath("$.items[0].quantity").value(5))
                .andExpect(jsonPath("$.items[0].lineTotal").value(999.95))
                .andExpect(jsonPath("$.subtotal").value(999.95))
                .andExpect(jsonPath("$.itemCount").value(5));
    }

    @Test
    @DisplayName("LineTotal, subtotal and itemCount math is correct with two products and different quantities")
    void math_isCorrectForMultipleProducts() throws Exception {
        Product p1 = createProduct("Product P1", new BigDecimal("100.00"), 20, true);
        Product p2 = createProduct("Product P2", new BigDecimal("25.50"), 20, true);

        // Add p1 with qty 2 -> 200.00
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p1.getId(), 2))))
                .andExpect(status().isOk());

        // Add p2 with qty 3 -> 76.50
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p2.getId(), 3))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].product.id").value(p1.getId()))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.items[0].lineTotal").value(200.00))
                .andExpect(jsonPath("$.items[1].product.id").value(p2.getId()))
                .andExpect(jsonPath("$.items[1].quantity").value(3))
                .andExpect(jsonPath("$.items[1].lineTotal").value(76.50))
                .andExpect(jsonPath("$.subtotal").value(276.50))
                .andExpect(jsonPath("$.itemCount").value(5));
    }

    @Test
    @DisplayName("Validation and stock rules: quantity 0, negative, missing, above stock, exact stock, out-of-stock, 404")
    void validationAndStockRules() throws Exception {
        Product pStock5 = createProduct("Stock 5 Product", new BigDecimal("50.00"), 5, true);
        Product pStock0 = createProduct("Stock 0 Product", new BigDecimal("50.00"), 0, true);
        Product pInactive = createProduct("Inactive Product", new BigDecimal("50.00"), 10, false);

        // Quantity 0 -> 400 with fieldErrors
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\": " + pStock5.getId() + ", \"quantity\": 0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("quantity")));

        // Quantity negative -> 400 with fieldErrors
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\": " + pStock5.getId() + ", \"quantity\": -2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("quantity")));

        // Missing quantity -> 400 with fieldErrors
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\": " + pStock5.getId() + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("quantity")));

        // Missing productId -> 400 with fieldErrors
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\": 1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("productId")));

        // Quantity above stock -> 400 ("Only N left in stock")
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(pStock5.getId(), 6))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Only 5 left in stock"));

        // Adding exact stock works
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(pStock5.getId(), 5))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].quantity").value(5));

        // One more is rejected
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(pStock5.getId(), 1))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Only 5 left in stock"));

        // Out-of-stock product returns 400 ("Out of stock")
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(pStock0.getId(), 1))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Out of stock"));

        // Missing product -> 404
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(999999L, 1))))
                .andExpect(status().isNotFound());

        // Inactive product -> 404
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(pInactive.getId(), 1))))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("PUT updates quantity; PUT above stock is 400; PUT on another user's item is 404")
    void putRules() throws Exception {
        Product p = createProduct("Put Test Product", new BigDecimal("75.00"), 8, true);

        // Add item as demoUser
        MvcResult addResult = mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p.getId(), 2))))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode root = objectMapper.readTree(addResult.getResponse().getContentAsString());
        long itemId = root.get("items").get(0).get("id").asLong();

        // Valid PUT updates quantity
        mockMvc.perform(put("/api/cart/items/" + itemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateCartItemRequest(4))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].quantity").value(4))
                .andExpect(jsonPath("$.items[0].lineTotal").value(300.00))
                .andExpect(jsonPath("$.subtotal").value(300.00))
                .andExpect(jsonPath("$.itemCount").value(4));

        // PUT with quantity above stock -> 400
        mockMvc.perform(put("/api/cart/items/" + itemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateCartItemRequest(10))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Only 8 left in stock"));

        // PUT with quantity 0 or negative -> 400 with fieldErrors
        mockMvc.perform(put("/api/cart/items/" + itemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateCartItemRequest(0))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("quantity")));

        // PUT on another user's item -> 404 (adminUser accessing demoUser's item)
        mockMvc.perform(put("/api/cart/items/" + itemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateCartItemRequest(3))))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("DELETE item works and returns updated cart; DELETE another user's item is 404; DELETE /api/cart returns 204")
    void deleteRules() throws Exception {
        Product p1 = createProduct("Del Prod 1", new BigDecimal("10.00"), 10, true);
        Product p2 = createProduct("Del Prod 2", new BigDecimal("20.00"), 10, true);

        // Add both products
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p1.getId(), 1))))
                .andExpect(status().isOk());

        MvcResult add2 = mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p2.getId(), 2))))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode root = objectMapper.readTree(add2.getResponse().getContentAsString());
        long item1Id = root.get("items").get(0).get("id").asLong();
        long item2Id = root.get("items").get(1).get("id").asLong();

        // Admin cannot delete demoUser's item -> 404
        mockMvc.perform(delete("/api/cart/items/" + item1Id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        // Demo user deletes item 1 -> 200 with updated cart (only item 2 remains)
        mockMvc.perform(delete("/api/cart/items/" + item1Id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].id").value(item2Id))
                .andExpect(jsonPath("$.subtotal").value(40.00))
                .andExpect(jsonPath("$.itemCount").value(2));

        // DELETE /api/cart -> 204
        mockMvc.perform(delete("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());

        // Cart is now empty
        mockMvc.perform(get("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.subtotal").value(0.00))
                .andExpect(jsonPath("$.itemCount").value(0));
    }

    @Test
    @DisplayName("Inactive product line is hidden from GET and totals, but cleared on DELETE /api/cart")
    void inactiveProduct_hiddenFromGetAndTotals() throws Exception {
        Product p = createProduct("Soon Inactive", new BigDecimal("50.00"), 10, true);

        // Add to cart
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p.getId(), 2))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itemCount").value(2));

        // Deactivate product
        p.setActive(false);
        productRepository.save(p);

        // GET /api/cart -> hidden from response and totals
        mockMvc.perform(get("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.subtotal").value(0.00))
                .andExpect(jsonPath("$.itemCount").value(0));

        // Verify row still exists in database
        assertThat(cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(demoUser.getId())).hasSize(1);

        // DELETE /api/cart clears all lines including inactive
        mockMvc.perform(delete("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());

        // Verify database row is deleted
        assertThat(cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(demoUser.getId())).isEmpty();
    }

    @Test
    @DisplayName("User isolation: User A's cart is invisible to User B")
    void userIsolation() throws Exception {
        Product p1 = createProduct("User A Prod", new BigDecimal("30.00"), 10, true);
        Product p2 = createProduct("User B Prod", new BigDecimal("40.00"), 10, true);

        // User A (demo) adds p1
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p1.getId(), 1))))
                .andExpect(status().isOk());

        // User B (admin) sees empty cart
        mockMvc.perform(get("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)));

        // User B adds p2
        mockMvc.perform(post("/api/cart/items")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p2.getId(), 3))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].product.id").value(p2.getId()));

        // User A still only sees p1
        mockMvc.perform(get("/api/cart")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].product.id").value(p1.getId()));
    }

    @Test
    @DisplayName("Anonymous requests return 401")
    void anonymousRequests_return401() throws Exception {
        mockMvc.perform(get("/api/cart"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/cart/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\": 1, \"quantity\": 1}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/cart/items/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\": 1}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/cart/items/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/cart"))
                .andExpect(status().isUnauthorized());
    }
}
