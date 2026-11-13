package com.shopsmart.recommendation;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class RecommendationNonTransactionalSmokeTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    @DisplayName("Trending smoke test on seed data without surrounding transaction")
    void testTrendingSmoke() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/recommendations/trending")
                        .param("limit", "12"))
                .andExpect(status().isOk())
                .andReturn();

        List<RecommendedProduct> products = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<List<RecommendedProduct>>() {}
        );

        assertThat(products).isNotEmpty();
        assertThat(products.size()).isLessThanOrEqualTo(12);

        // Verify descending scores
        for (int i = 0; i < products.size() - 1; i++) {
            assertThat(products.get(i).score()).isGreaterThanOrEqualTo(products.get(i + 1).score());
        }

        // Verify with jdbcTemplate that returned products are active with stock > 0
        for (RecommendedProduct p : products) {
            Boolean active = jdbcTemplate.queryForObject(
                    "SELECT active FROM products WHERE id = ?",
                    Boolean.class,
                    p.id()
            );
            Integer stock = jdbcTemplate.queryForObject(
                    "SELECT stock FROM products WHERE id = ?",
                    Integer.class,
                    p.id()
            );
            assertThat(active).isTrue();
            assertThat(stock).isGreaterThan(0);
        }
    }

    @Test
    @DisplayName("New arrivals smoke test on seed data without surrounding transaction")
    void testNewArrivalsSmoke() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/recommendations/new-arrivals")
                        .param("limit", "12"))
                .andExpect(status().isOk())
                .andReturn();

        List<RecommendedProduct> products = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<List<RecommendedProduct>>() {}
        );

        assertThat(products).isNotEmpty();
        assertThat(products.size()).isLessThanOrEqualTo(12);

        // Verify with jdbcTemplate that returned products are active with stock > 0
        for (RecommendedProduct p : products) {
            Boolean active = jdbcTemplate.queryForObject(
                    "SELECT active FROM products WHERE id = ?",
                    Boolean.class,
                    p.id()
            );
            Integer stock = jdbcTemplate.queryForObject(
                    "SELECT stock FROM products WHERE id = ?",
                    Integer.class,
                    p.id()
            );
            assertThat(active).isTrue();
            assertThat(stock).isGreaterThan(0);
        }
    }

    @Test
    @DisplayName("Similar products smoke test on seed data without surrounding transaction")
    void testSimilarSmoke() throws Exception {
        Long sampleId = jdbcTemplate.queryForObject(
                "SELECT id FROM products WHERE active = true AND stock > 0 LIMIT 1",
                Long.class
        );
        assertThat(sampleId).isNotNull();

        MvcResult result = mockMvc.perform(get("/api/recommendations/similar/{productId}", sampleId)
                        .param("limit", "8"))
                .andExpect(status().isOk())
                .andReturn();

        List<RecommendedProduct> products = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<List<RecommendedProduct>>() {}
        );

        assertThat(products.size()).isLessThanOrEqualTo(8);

        // Target product itself must not be in the list
        for (RecommendedProduct p : products) {
            assertThat(p.id()).isNotEqualTo(sampleId);
            Boolean active = jdbcTemplate.queryForObject(
                    "SELECT active FROM products WHERE id = ?",
                    Boolean.class,
                    p.id()
            );
            Integer stock = jdbcTemplate.queryForObject(
                    "SELECT stock FROM products WHERE id = ?",
                    Integer.class,
                    p.id()
            );
            assertThat(active).isTrue();
            assertThat(stock).isGreaterThan(0);
        }
    }
}
