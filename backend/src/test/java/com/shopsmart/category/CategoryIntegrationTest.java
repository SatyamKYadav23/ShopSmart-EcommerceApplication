package com.shopsmart.category;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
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
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CategoryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String adminToken;
    private String customerToken;

    @BeforeEach
    void setUp() {
        adminToken = jwtService.generateToken(1L, "admin@shopsmart.com", Role.ADMIN);
        customerToken = jwtService.generateToken(2L, "customer@shopsmart.com", Role.CUSTOMER);
    }

    @Test
    @DisplayName("Public list works without a token and contains the 8 seeded categories with productCount 15")
    void publicList_worksWithoutToken_contains8SeededCategories() throws Exception {
        mockMvc.perform(get("/api/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(8))))
                .andExpect(jsonPath("$[*].name", hasItems(
                        "Electronics", "Mobiles", "Fashion", "Footwear",
                        "Home & Kitchen", "Books", "Beauty", "Sports"
                )))
                .andExpect(jsonPath("$[?(@.slug == 'electronics')].productCount").value(hasItem(15)))
                .andExpect(jsonPath("$[?(@.slug == 'mobiles')].productCount").value(hasItem(15)))
                .andExpect(jsonPath("$[?(@.slug == 'fashion')].productCount").value(hasItem(15)));
    }

    @Test
    @DisplayName("Admin create returns 201 with right slug; duplicate and different-case duplicate return 409; blank returns 400")
    void adminCreate_validationsAndConflicts() throws Exception {
        CategoryRequest req = new CategoryRequest("Outdoor & Gardening");

        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.name").value("Outdoor & Gardening"))
                .andExpect(jsonPath("$.slug").value("outdoor-gardening"))
                .andExpect(jsonPath("$.productCount").value(0));

        // Exact duplicate
        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        // Different-case duplicate
        CategoryRequest diffCase = new CategoryRequest("OUTDOOR & GARDENING");
        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(diffCase)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        // Blank name -> 400 with fieldErrors
        CategoryRequest blank = new CategoryRequest("   ");
        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(blank)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("name")));
    }

    @Test
    @DisplayName("Customer create returns 403; anonymous create returns 401")
    void create_unauthorizedAndForbidden() throws Exception {
        CategoryRequest req = new CategoryRequest("New Gadgets");

        // Customer -> 403
        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"));

        // Anonymous -> 401
        mockMvc.perform(post("/api/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"));
    }

    @Test
    @DisplayName("Admin rename updates name and slug; collision returns 409; missing returns 404")
    void adminRename_updatesSlugAndChecksCollisions() throws Exception {
        Category cat = categoryRepository.save(Category.builder()
                .name("Old Category")
                .slug("old-category")
                .build());
        Long catId = cat.getId();

        // Valid rename
        CategoryRequest renameReq = new CategoryRequest("Updated Category");
        mockMvc.perform(put("/api/categories/" + catId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(renameReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Category"))
                .andExpect(jsonPath("$.slug").value("updated-category"));

        // Rename to its own current name is allowed
        mockMvc.perform(put("/api/categories/" + catId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(renameReq)))
                .andExpect(status().isOk());

        // Rename colliding with another category -> 409
        CategoryRequest collisionReq = new CategoryRequest("Electronics");
        mockMvc.perform(put("/api/categories/" + catId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(collisionReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        // Missing ID -> 404
        mockMvc.perform(put("/api/categories/999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(renameReq)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("Delete: 204 for empty category, 404 afterwards, 409 when products exist, 403 for customer")
    void deleteCategory_flowAndConstraints() throws Exception {
        Category emptyCat = categoryRepository.save(Category.builder()
                .name("Delete Me")
                .slug("delete-me")
                .build());
        Long emptyId = emptyCat.getId();

        // Customer -> 403
        mockMvc.perform(delete("/api/categories/" + emptyId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Admin delete -> 204
        mockMvc.perform(delete("/api/categories/" + emptyId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // 404 afterwards
        mockMvc.perform(delete("/api/categories/" + emptyId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        // Category with products -> 409 "Category has products"
        Category catWithProduct = categoryRepository.save(Category.builder()
                .name("Category With Products")
                .slug("category-with-products")
                .build());
        Long catWithProdId = catWithProduct.getId();

        jdbcTemplate.update(
                "INSERT INTO products (name, price, category_id, stock, active) VALUES (?, ?, ?, ?, ?)",
                "Sample Product", new BigDecimal("49.99"), catWithProdId, 25, true
        );

        mockMvc.perform(delete("/api/categories/" + catWithProdId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Category has products"));
    }
}
