package com.shopsmart.wishlist;

import com.shopsmart.product.Product;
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
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Non-transactional test class to replicate production behavior where open-in-view=false and each HTTP request runs in its own transaction without a surrounding test session.
@SpringBootTest
@AutoConfigureMockMvc
class WishlistNonTransactionalRegressionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private WishlistItemRepository wishlistItemRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    private User demoUser;
    private String demoToken;

    @BeforeEach
    void setUp() {
        demoUser = userRepository.findByEmail("demo@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("demo@shopsmart.com not found"));
        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());
        wishlistItemRepository.deleteByUserId(demoUser.getId());
    }

    @AfterEach
    void tearDown() {
        if (demoUser != null) {
            wishlistItemRepository.deleteByUserId(demoUser.getId());
        }
    }

    @Test
    @DisplayName("Non-transactional flow: add (201), add again (200), list, and delete (204)")
    void wishlist_nonTransactionalFlow_succeeds() throws Exception {
        Product product = productRepository.findAll().stream()
                .filter(Product::isActive)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No active product found"));

        Long productId = product.getId();

        // 1. Add product -> expect 201 Created
        mockMvc.perform(post("/api/wishlist/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(productId))
                .andExpect(jsonPath("$.name").value(product.getName()))
                .andExpect(jsonPath("$.categoryName").isNotEmpty());

        // 2. Add same product again -> expect 200 OK (idempotent)
        mockMvc.perform(post("/api/wishlist/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(productId))
                .andExpect(jsonPath("$.name").value(product.getName()));

        // 3. List wishlist -> expect product present in list
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(productId))
                .andExpect(jsonPath("$[0].categoryName").isNotEmpty());

        // 4. Remove product -> expect 204 No Content
        mockMvc.perform(delete("/api/wishlist/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());

        // 5. Verify wishlist is empty
        mockMvc.perform(get("/api/wishlist")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
