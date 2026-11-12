package com.shopsmart.wishlist;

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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class WishlistIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private WishlistItemRepository wishlistItemRepository;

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

        wishlistItemRepository.deleteByUserId(demoUser.getId());
        wishlistItemRepository.deleteByUserId(adminUser.getId());
    }

    private Product createProduct(String name, BigDecimal price, boolean active) {
        return productRepository.save(Product.builder()
                .name(name)
                .description("Description for " + name)
                .price(price)
                .brand("Brand")
                .category(category)
                .stock(10)
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/400/400")
                .avgRating(BigDecimal.valueOf(4.50).setScale(2))
                .ratingCount(12)
                .viewCount(100L)
                .purchaseCount(20L)
                .active(active)
                .createdAt(Instant.now())
                .build());
    }

    @Test
    @DisplayName("Empty wishlist returns [] and ids returns []")
    void emptyWishlist_returnsEmptyLists() throws Exception {
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/wishlist/ids")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("First add returns 201 and appears in GET and /ids; adding same product again returns 200 and only one entry")
    void addProduct_idempotent() throws Exception {
        Product p = createProduct("Wishlist Prod 1", new BigDecimal("499.00"), true);

        // First add -> 201 Created
        mockMvc.perform(post("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(p.getId()))
                .andExpect(jsonPath("$.name").value(p.getName()))
                .andExpect(jsonPath("$.price").value(499.00));

        // Appears in GET /api/wishlist
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(p.getId()));

        // Appears in GET /api/wishlist/ids
        mockMvc.perform(get("/api/wishlist/ids")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0]").value(p.getId()));

        // Second add -> 200 OK (idempotent, no second entry created)
        mockMvc.perform(post("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(p.getId()));

        // Still only 1 entry in GET and /ids
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        mockMvc.perform(get("/api/wishlist/ids")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    @DisplayName("Most recently added product comes first")
    void order_mostRecentlyAddedFirst() throws Exception {
        Product p1 = createProduct("First Added", new BigDecimal("100.00"), true);
        Product p2 = createProduct("Second Added", new BigDecimal("200.00"), true);

        mockMvc.perform(post("/api/wishlist/" + p1.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/wishlist/" + p2.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated());

        // Second added must come first (descending order)
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value(p2.getId()))
                .andExpect(jsonPath("$[1].id").value(p1.getId()));

        mockMvc.perform(get("/api/wishlist/ids")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0]").value(p2.getId()))
                .andExpect(jsonPath("$[1]").value(p1.getId()));
    }

    @Test
    @DisplayName("Unknown product id and inactive product id return 404 on POST")
    void addProduct_notFoundOrInactive_returns404() throws Exception {
        Product pInactive = createProduct("Inactive Wishlist Prod", new BigDecimal("150.00"), false);

        // Unknown product id -> 404
        mockMvc.perform(post("/api/wishlist/999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNotFound());

        // Inactive product -> 404
        mockMvc.perform(post("/api/wishlist/" + pInactive.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("DELETE removes the entry; deleting again and deleting an unknown id both return 204")
    void deleteProduct_idempotent() throws Exception {
        Product p = createProduct("Delete Target", new BigDecimal("50.00"), true);

        // Add to wishlist
        mockMvc.perform(post("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated());

        // First delete -> 204
        mockMvc.perform(delete("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());

        // Verify removed
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Delete again -> 204
        mockMvc.perform(delete("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());

        // Delete unknown product id -> 204
        mockMvc.perform(delete("/api/wishlist/999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("An inactive product is hidden from GET and /ids")
    void inactiveProduct_hiddenFromGetAndIds() throws Exception {
        Product p = createProduct("Becomes Inactive", new BigDecimal("75.00"), true);

        // Add active product to wishlist
        mockMvc.perform(post("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated());

        // Make product inactive in DB
        p.setActive(false);
        productRepository.save(p);

        // Hidden from GET /api/wishlist
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Hidden from GET /api/wishlist/ids
        mockMvc.perform(get("/api/wishlist/ids")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Row still exists in DB
        assertThat(wishlistItemRepository.findByUserIdOrderByAddedAtDescIdDesc(demoUser.getId())).hasSize(1);
    }

    @Test
    @DisplayName("User isolation: one user's wishlist is invisible to another and DELETE never touches another user's row")
    void userIsolation() throws Exception {
        Product p = createProduct("Isolated Product", new BigDecimal("300.00"), true);

        // Demo user adds product
        mockMvc.perform(post("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated());

        // Admin user's wishlist is empty
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Admin user attempts to DELETE the product
        mockMvc.perform(delete("/api/wishlist/" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Demo user's wishlist is completely unaffected
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(p.getId()));
    }

    @Test
    @DisplayName("Anonymous GET, GET /ids, POST and DELETE all return 401")
    void anonymousRequests_return401() throws Exception {
        mockMvc.perform(get("/api/wishlist"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/wishlist/ids"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/wishlist/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/wishlist/1"))
                .andExpect(status().isUnauthorized());
    }
}
