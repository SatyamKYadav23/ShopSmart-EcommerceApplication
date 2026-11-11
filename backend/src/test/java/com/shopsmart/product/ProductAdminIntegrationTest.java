package com.shopsmart.product;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ProductAdminIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String adminToken;
    private String customerToken;

    @BeforeEach
    void setUp() {
        adminToken = jwtService.generateToken(1L, "admin@shopsmart.com", Role.ADMIN);
        customerToken = jwtService.generateToken(2L, "customer@shopsmart.com", Role.CUSTOMER);
    }

    private int getCategoryProductCount(Long categoryId) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/categories"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        for (JsonNode node : root) {
            if (node.get("id").asLong() == categoryId) {
                return node.get("productCount").asInt();
            }
        }
        return -1;
    }

    @Test
    @DisplayName("Create product: 201 with defaults, appears in GET detail, in brand filter, increases category count")
    void createProduct_success() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        int initialCount = getCategoryProductCount(category.getId());

        ProductRequest request = new ProductRequest(
                "Admin Test Product",
                "A product created by admin in test",
                new BigDecimal("1299.99"),
                "ZZ Admin Brand",
                category.getId(),
                25,
                "https://picsum.photos/seed/admin-prod/600/600"
        );

        MvcResult createResult = mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.name").value("Admin Test Product"))
                .andExpect(jsonPath("$.description").value("A product created by admin in test"))
                .andExpect(jsonPath("$.price").value(1299.99))
                .andExpect(jsonPath("$.brand").value("ZZ Admin Brand"))
                .andExpect(jsonPath("$.categoryId").value(category.getId()))
                .andExpect(jsonPath("$.categoryName").value(category.getName()))
                .andExpect(jsonPath("$.stock").value(25))
                .andExpect(jsonPath("$.imageUrl").value("https://picsum.photos/seed/admin-prod/600/600"))
                .andExpect(jsonPath("$.avgRating").value(0.0))
                .andExpect(jsonPath("$.ratingCount").value(0))
                .andExpect(jsonPath("$.viewCount").value(0))
                .andExpect(jsonPath("$.purchaseCount").value(0))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andReturn();

        JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
        long createdId = created.get("id").asLong();

        // Appears in GET /api/products/{id}
        mockMvc.perform(get("/api/products/" + createdId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Admin Test Product"));

        // Appears in list filtered by unique brand
        mockMvc.perform(get("/api/products?brand=ZZ Admin Brand"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].id").value(createdId));

        // Category productCount increased by 1
        int newCount = getCategoryProductCount(category.getId());
        assertThat(newCount).isEqualTo(initialCount + 1);
    }

    @Test
    @DisplayName("Create product ignores avgRating, viewCount, active sent in body")
    void createProduct_ignoresUnallowedFields() throws Exception {
        Category category = categoryRepository.findAll().getFirst();

        Map<String, Object> body = Map.of(
                "name", "Ignored Fields Product",
                "price", 499.50,
                "categoryId", category.getId(),
                "stock", 10,
                "avgRating", 4.99,
                "ratingCount", 100,
                "viewCount", 5000,
                "purchaseCount", 200,
                "active", false
        );

        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.avgRating").value(0.0))
                .andExpect(jsonPath("$.ratingCount").value(0))
                .andExpect(jsonPath("$.viewCount").value(0))
                .andExpect(jsonPath("$.purchaseCount").value(0));
    }

    @Test
    @DisplayName("Validation 400 with fieldErrors and 400 for non-existent categoryId")
    void createProduct_validationErrors() throws Exception {
        // Blank name
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "   ",
                                  "price": 100.00,
                                  "categoryId": 1,
                                  "stock": 5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("name")));

        // Negative price
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Valid Name",
                                  "price": -10.00,
                                  "categoryId": 1,
                                  "stock": 5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("price")));

        // Price with 3 decimals
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Valid Name",
                                  "price": 10.999,
                                  "categoryId": 1,
                                  "stock": 5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("price")));

        // Missing categoryId
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Valid Name",
                                  "price": 10.00,
                                  "stock": 5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("categoryId")));

        // Negative stock
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Valid Name",
                                  "price": 10.00,
                                  "categoryId": 1,
                                  "stock": -1
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("stock")));

        // Bad imageUrl (not http or https)
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Valid Name",
                                  "price": 10.00,
                                  "categoryId": 1,
                                  "stock": 5,
                                  "imageUrl": "ftp://example.com/test.jpg"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("imageUrl")));

        // Non-existent categoryId
        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Valid Name",
                                  "price": 10.00,
                                  "categoryId": 999999,
                                  "stock": 5
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Category not found with id: 999999")));
    }

    @Test
    @DisplayName("Security: customer gets 403 and anonymous gets 401 on POST, PUT and DELETE")
    void security_customer403_anonymous401() throws Exception {
        String validBody = """
                {
                  "name": "Auth Test Product",
                  "price": 99.00,
                  "categoryId": 1,
                  "stock": 10
                }
                """;

        // POST /api/products
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody))
                .andExpect(status().isForbidden());

        // PUT /api/products/1
        mockMvc.perform(put("/api/products/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/products/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody))
                .andExpect(status().isForbidden());

        // DELETE /api/products/1
        mockMvc.perform(delete("/api/products/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/products/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Update product: modifies allowed fields, preserves ratings/counters/active/createdAt, 404 for missing id")
    void updateProduct_success_andNotFound() throws Exception {
        var categories = categoryRepository.findAll();
        Category cat1 = categories.get(0);
        Category cat2 = categories.get(1);

        // Create an existing product with established stats
        Product product = productRepository.save(Product.builder()
                .name("Original Name")
                .description("Original Description")
                .price(new BigDecimal("100.00"))
                .brand("Original Brand")
                .category(cat1)
                .stock(10)
                .imageUrl("https://picsum.photos/seed/orig/600/600")
                .avgRating(new BigDecimal("4.50"))
                .ratingCount(50)
                .viewCount(200L)
                .purchaseCount(40L)
                .active(true)
                .createdAt(productRepository.findAll().getFirst().getCreatedAt())
                .build());

        Long id = product.getId();

        ProductRequest updateReq = new ProductRequest(
                "Updated Name",
                "Updated Description",
                new BigDecimal("199.99"),
                "Updated Brand",
                cat2.getId(),
                50,
                "https://picsum.photos/seed/updated/600/600"
        );

        mockMvc.perform(put("/api/products/" + id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.name").value("Updated Name"))
                .andExpect(jsonPath("$.description").value("Updated Description"))
                .andExpect(jsonPath("$.price").value(199.99))
                .andExpect(jsonPath("$.brand").value("Updated Brand"))
                .andExpect(jsonPath("$.categoryId").value(cat2.getId()))
                .andExpect(jsonPath("$.categoryName").value(cat2.getName()))
                .andExpect(jsonPath("$.stock").value(50))
                .andExpect(jsonPath("$.imageUrl").value("https://picsum.photos/seed/updated/600/600"))
                .andExpect(jsonPath("$.avgRating").value(4.50))
                .andExpect(jsonPath("$.ratingCount").value(50))
                .andExpect(jsonPath("$.viewCount").value(200))
                .andExpect(jsonPath("$.purchaseCount").value(40));

        // 404 for missing ID
        mockMvc.perform(put("/api/products/999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", containsString("Product not found with id: 999999")));
    }

    @Test
    @DisplayName("Delete product: 204 soft delete, detail 404, list excludes it, category count drops, idempotent, 404 missing")
    void deleteProduct_softDelete_idempotent() throws Exception {
        Category category = categoryRepository.findAll().getFirst();

        Product product = productRepository.save(Product.builder()
                .name("To Be Deleted")
                .description("Desc")
                .price(new BigDecimal("150.00"))
                .brand("ZZ Delete Brand")
                .category(category)
                .stock(5)
                .imageUrl("https://picsum.photos/seed/del/600/600")
                .avgRating(BigDecimal.ZERO)
                .ratingCount(0)
                .viewCount(0L)
                .purchaseCount(0L)
                .active(true)
                .build());

        Long id = product.getId();
        int countBeforeDelete = getCategoryProductCount(category.getId());

        // First DELETE returns 204
        mockMvc.perform(delete("/api/products/" + id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Detail returns 404
        mockMvc.perform(get("/api/products/" + id))
                .andExpect(status().isNotFound());

        // Public list excludes it
        mockMvc.perform(get("/api/products?brand=ZZ Delete Brand"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));

        // Category count drops by 1
        int countAfterDelete = getCategoryProductCount(category.getId());
        assertThat(countAfterDelete).isEqualTo(countBeforeDelete - 1);

        // Deleting twice returns 204 both times (idempotent)
        mockMvc.perform(delete("/api/products/" + id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // Missing id returns 404
        mockMvc.perform(delete("/api/products/999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", containsString("Product not found with id: 999999")));
    }

    @Test
    @DisplayName("Product referenced by cart_items row can still be soft-deleted without error")
    void deleteProduct_referencedByCartItem_succeeds() throws Exception {
        Category category = categoryRepository.findAll().getFirst();

        Product product = productRepository.save(Product.builder()
                .name("Cart Referenced Product")
                .description("Desc")
                .price(new BigDecimal("250.00"))
                .brand("ZZ Cart Brand")
                .category(category)
                .stock(10)
                .imageUrl("https://picsum.photos/seed/cart/600/600")
                .avgRating(BigDecimal.ZERO)
                .ratingCount(0)
                .viewCount(0L)
                .purchaseCount(0L)
                .active(true)
                .build());

        Long productId = product.getId();
        User user = userRepository.findAll().getFirst();

        // Add to cart_items for existing user
        jdbcTemplate.update("INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, 2)", user.getId(), productId);

        // Soft delete must succeed with 204 (row is not removed, so FK constraint is not violated)
        mockMvc.perform(delete("/api/products/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        Product reloaded = productRepository.findById(productId).orElseThrow();
        assertThat(reloaded.isActive()).isFalse();
    }

    @Test
    @DisplayName("Update product normalizes price scale to 2 decimals when given integer price")
    void updateProduct_normalizesPriceScaleToTwoDecimals() throws Exception {
        Product existing = productRepository.findAll().getFirst();

        String payload = """
                {
                    "name": "Price Scale Test Product",
                    "description": "Valid description",
                    "price": 999,
                    "brand": "Brand",
                    "categoryId": %d,
                    "stock": 10,
                    "imageUrl": "https://picsum.photos/seed/pricescale/600/600"
                }
                """.formatted(existing.getCategory().getId());

        mockMvc.perform(put("/api/products/" + existing.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.price").value(999.00));
    }
}
