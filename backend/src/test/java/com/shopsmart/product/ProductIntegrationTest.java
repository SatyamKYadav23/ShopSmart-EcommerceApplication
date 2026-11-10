package com.shopsmart.product;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import jakarta.persistence.EntityManager;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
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
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@Transactional
class ProductIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private EntityManager entityManager;

    private Product createProduct(
            Category category,
            String name,
            String brand,
            BigDecimal price,
            BigDecimal avgRating,
            int ratingCount,
            int stock,
            boolean active,
            Instant createdAt,
            long viewCount,
            long purchaseCount
    ) {
        Product p = Product.builder()
                .name(name)
                .description("Test description for " + name)
                .brand(brand)
                .price(price)
                .category(category)
                .avgRating(avgRating)
                .ratingCount(ratingCount)
                .stock(stock)
                .active(active)
                .createdAt(createdAt)
                .viewCount(viewCount)
                .purchaseCount(purchaseCount)
                .imageUrl("https://picsum.photos/seed/test/600/600")
                .build();
        return productRepository.save(p);
    }

    @Test
    @DisplayName("Default list: 200, page 0, size 12, 12 items, totalElements >= 120, ordered by newest")
    void defaultList_returnsPageZeroWith12Items_orderedByNewestFirst() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(12))
                .andExpect(jsonPath("$.totalElements").value(greaterThanOrEqualTo(120)))
                .andExpect(jsonPath("$.content", hasSize(12)))
                .andExpect(jsonPath("$.last").value(false))
                .andExpect(jsonPath("$.content[0].id").isNumber())
                .andExpect(jsonPath("$.content[0].name").isString())
                .andExpect(jsonPath("$.content[0].price").isNumber())
                .andExpect(jsonPath("$.content[0].brand").isString())
                .andExpect(jsonPath("$.content[0].categoryId").isNumber())
                .andExpect(jsonPath("$.content[0].categoryName").isString())
                .andExpect(jsonPath("$.content[0].imageUrl").isString())
                .andExpect(jsonPath("$.content[0].avgRating").isNumber())
                .andExpect(jsonPath("$.content[0].ratingCount").isNumber())
                .andExpect(jsonPath("$.content[0].stock").isNumber());
    }

    @Test
    @DisplayName("Pagination: size=5&page=2 returns 5 items; page beyond last returns empty list with last=true")
    void pagination_worksCorrectly() throws Exception {
        mockMvc.perform(get("/api/products?size=5&page=2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(2))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.content", hasSize(5)));

        mockMvc.perform(get("/api/products?size=50&page=100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.last").value(true));
    }

    @Test
    @DisplayName("Validation 400s: invalid page, size, sort, price, rating, categoryId")
    void validation_returns400ForInvalidParameters() throws Exception {
        mockMvc.perform(get("/api/products?size=0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Page size")));

        mockMvc.perform(get("/api/products?size=51"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Page size")));

        mockMvc.perform(get("/api/products?page=-1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Page index")));

        mockMvc.perform(get("/api/products?sort=bogus"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Unknown sort value")));

        mockMvc.perform(get("/api/products?minPrice=500&maxPrice=100"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("minPrice")));

        mockMvc.perform(get("/api/products?minRating=6"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("minRating")));

        mockMvc.perform(get("/api/products?categoryId=abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Invalid parameter")));
    }

    @Test
    @DisplayName("Filter: categoryId exact, unknown categoryId returns empty page 200")
    void filterByCategoryId_returnsOnlyMatchingCategory_andEmptyPageForUnknown() throws Exception {
        Category category = categoryRepository.findAll().getFirst();

        mockMvc.perform(get("/api/products?categoryId=" + category.getId() + "&size=50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(greaterThan(0))))
                .andExpect(jsonPath("$.content[*].categoryId", everyItem(is(category.getId().intValue()))));

        mockMvc.perform(get("/api/products?categoryId=999999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    @DisplayName("Filter: brand case-insensitive exact match")
    void filterByBrand_isCaseInsensitiveExact() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        createProduct(category, "Brand Test Prod 1", "ZZ Test Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);

        mockMvc.perform(get("/api/products?brand=zz test brand"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].brand").value("ZZ Test Brand"));

        mockMvc.perform(get("/api/products?brand=ZZ TEST BRAND"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].brand").value("ZZ Test Brand"));
    }

    @Test
    @DisplayName("Filter: price range with inclusive edges")
    void filterByPriceRange_inclusiveEdges() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        createProduct(category, "Price Edge Low", "ZZ Price Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);
        createProduct(category, "Price Edge Mid", "ZZ Price Brand", new BigDecimal("150.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);
        createProduct(category, "Price Edge High", "ZZ Price Brand", new BigDecimal("200.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);

        mockMvc.perform(get("/api/products?brand=ZZ Price Brand&minPrice=100.00&maxPrice=200.00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(3)));

        mockMvc.perform(get("/api/products?brand=ZZ Price Brand&minPrice=100.00&maxPrice=100.00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].name").value("Price Edge Low"));

        mockMvc.perform(get("/api/products?brand=ZZ Price Brand&minPrice=100.01&maxPrice=149.99"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));
    }

    @Test
    @DisplayName("Filter: minRating (avg_rating >= minRating)")
    void filterByMinRating_returnsProductsWithEqualOrHigherRating() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        createProduct(category, "Rated 4.5", "ZZ Rating Brand", new BigDecimal("100.00"),
                new BigDecimal("4.50"), 10, 10, true, Instant.now(), 10, 2);
        createProduct(category, "Rated 3.5", "ZZ Rating Brand", new BigDecimal("100.00"),
                new BigDecimal("3.50"), 10, 10, true, Instant.now(), 10, 2);

        mockMvc.perform(get("/api/products?brand=ZZ Rating Brand&minRating=4.50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].name").value("Rated 4.5"));
    }

    @Test
    @DisplayName("Filter: q matches name or brand case-insensitively, %, _ and \\ are escaped")
    void filterByQ_matchesNameOrBrandAndEscapesSpecialChars() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        createProduct(category, "Ultra Gaming Headset", "ZZ Audio Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);

        // Name match case-insensitive
        mockMvc.perform(get("/api/products?q=gaming"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].name", hasItem("Ultra Gaming Headset")));

        // Brand match case-insensitive
        mockMvc.perform(get("/api/products?q=audio brand"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].name", hasItem("Ultra Gaming Headset")));

        // q="%" must not match all products; matches nothing since no product contains %
        mockMvc.perform(get("/api/products?q=%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));

        // q="_" matches nothing
        mockMvc.perform(get("/api/products?q=_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));
    }

    @Test
    @DisplayName("Filter: inactive excluded, out-of-stock included")
    void filter_inactiveExcluded_outOfStockIncluded() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        createProduct(category, "Inactive Item", "ZZ Inactive Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, false, Instant.now(), 10, 2);
        createProduct(category, "Out of Stock Item", "ZZ Stock Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 0, true, Instant.now(), 10, 2);

        // Inactive product is excluded
        mockMvc.perform(get("/api/products?brand=ZZ Inactive Brand"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));

        // Out-of-stock product is included
        mockMvc.perform(get("/api/products?brand=ZZ Stock Brand"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].name").value("Out of Stock Item"))
                .andExpect(jsonPath("$.content[0].stock").value(0));
    }

    @Test
    @DisplayName("Sort: price_asc and price_desc are monotonic and ties are stable (id asc)")
    void sort_priceAscAndDesc_areMonotonicWithStableTieBreaker() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        Product p1 = createProduct(category, "Tie 1", "ZZ Price Tie Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);
        Product p2 = createProduct(category, "Tie 2", "ZZ Price Tie Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);
        Product p3 = createProduct(category, "Cheap", "ZZ Price Tie Brand", new BigDecimal("50.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);
        Product p4 = createProduct(category, "Expensive", "ZZ Price Tie Brand", new BigDecimal("200.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 10, 2);

        // price_asc: Cheap (50), Tie 1 (100, lower id), Tie 2 (100, higher id), Expensive (200)
        MvcResult ascResult = mockMvc.perform(get("/api/products?brand=ZZ Price Tie Brand&sort=price_asc"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode ascContent = objectMapper.readTree(ascResult.getResponse().getContentAsString()).get("content");
        assertThat(ascContent.get(0).get("id").asLong()).isEqualTo(p3.getId());
        assertThat(ascContent.get(1).get("id").asLong()).isEqualTo(p1.getId());
        assertThat(ascContent.get(2).get("id").asLong()).isEqualTo(p2.getId());
        assertThat(ascContent.get(3).get("id").asLong()).isEqualTo(p4.getId());

        // price_desc: Expensive (200), Tie 1 (100, lower id), Tie 2 (100, higher id), Cheap (50)
        MvcResult descResult = mockMvc.perform(get("/api/products?brand=ZZ Price Tie Brand&sort=price_desc"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode descContent = objectMapper.readTree(descResult.getResponse().getContentAsString()).get("content");
        assertThat(descContent.get(0).get("id").asLong()).isEqualTo(p4.getId());
        assertThat(descContent.get(1).get("id").asLong()).isEqualTo(p1.getId());
        assertThat(descContent.get(2).get("id").asLong()).isEqualTo(p2.getId());
        assertThat(descContent.get(3).get("id").asLong()).isEqualTo(p3.getId());
    }

    @Test
    @DisplayName("Sort: rating (avgRating desc, ratingCount desc, id asc)")
    void sort_rating_ordersCorrectly() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        Product p1 = createProduct(category, "High Rating Low Votes", "ZZ Rating Tie Brand", new BigDecimal("100.00"),
                new BigDecimal("4.80"), 10, 10, true, Instant.now(), 10, 2);
        Product p2 = createProduct(category, "High Rating High Votes", "ZZ Rating Tie Brand", new BigDecimal("100.00"),
                new BigDecimal("4.80"), 100, 10, true, Instant.now(), 10, 2);
        Product p3 = createProduct(category, "Low Rating", "ZZ Rating Tie Brand", new BigDecimal("100.00"),
                new BigDecimal("3.50"), 500, 10, true, Instant.now(), 10, 2);

        MvcResult result = mockMvc.perform(get("/api/products?brand=ZZ Rating Tie Brand&sort=rating"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode content = objectMapper.readTree(result.getResponse().getContentAsString()).get("content");
        // p2 first (4.80, 100 votes), then p1 (4.80, 10 votes), then p3 (3.50)
        assertThat(content.get(0).get("id").asLong()).isEqualTo(p2.getId());
        assertThat(content.get(1).get("id").asLong()).isEqualTo(p1.getId());
        assertThat(content.get(2).get("id").asLong()).isEqualTo(p3.getId());
    }

    @Test
    @DisplayName("Sort: newest (createdAt desc, id desc)")
    void sort_newest_ordersCorrectly() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        Instant now = Instant.now();
        Product p1 = createProduct(category, "Older", "ZZ Newest Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, now.minus(5, ChronoUnit.DAYS), 10, 2);
        Product p2 = createProduct(category, "Newer 1", "ZZ Newest Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, now.minus(1, ChronoUnit.DAYS), 10, 2);
        Product p3 = createProduct(category, "Newer 2 Same Time", "ZZ Newest Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, now.minus(1, ChronoUnit.DAYS), 10, 2);

        MvcResult result = mockMvc.perform(get("/api/products?brand=ZZ Newest Brand&sort=newest"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode content = objectMapper.readTree(result.getResponse().getContentAsString()).get("content");
        // p3 has higher ID than p2 and same createdAt, so p3 first, then p2, then p1
        assertThat(content.get(0).get("id").asLong()).isEqualTo(p3.getId());
        assertThat(content.get(1).get("id").asLong()).isEqualTo(p2.getId());
        assertThat(content.get(2).get("id").asLong()).isEqualTo(p1.getId());
    }

    @Test
    @DisplayName("Sort: popular (purchaseCount desc, viewCount desc, id asc)")
    void sort_popular_ordersCorrectly() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        Product p1 = createProduct(category, "Low Purchases", "ZZ Popular Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 500, 5);
        Product p2 = createProduct(category, "High Purchases Low Views", "ZZ Popular Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 200, 50);
        Product p3 = createProduct(category, "High Purchases High Views", "ZZ Popular Brand", new BigDecimal("100.00"),
                BigDecimal.ZERO, 0, 10, true, Instant.now(), 400, 50);

        MvcResult result = mockMvc.perform(get("/api/products?brand=ZZ Popular Brand&sort=popular"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode content = objectMapper.readTree(result.getResponse().getContentAsString()).get("content");
        // p3 (50 purchases, 400 views), p2 (50 purchases, 200 views), p1 (5 purchases)
        assertThat(content.get(0).get("id").asLong()).isEqualTo(p3.getId());
        assertThat(content.get(1).get("id").asLong()).isEqualTo(p2.getId());
        assertThat(content.get(2).get("id").asLong()).isEqualTo(p1.getId());
    }

    @Test
    @DisplayName("Detail: 200 with all fields, 404 for missing id, 404 for inactive, 400 for non-numeric")
    void getProductDetail_returnsAllFieldsOrAppropriateErrors() throws Exception {
        Category category = categoryRepository.findAll().getFirst();
        Product activeProduct = createProduct(category, "Detail Item", "ZZ Detail Brand", new BigDecimal("199.99"),
                new BigDecimal("4.25"), 20, 15, true, Instant.now(), 150, 42);
        Product inactiveProduct = createProduct(category, "Inactive Detail", "ZZ Detail Brand", new BigDecimal("99.99"),
                BigDecimal.ZERO, 0, 5, false, Instant.now(), 10, 1);

        mockMvc.perform(get("/api/products/" + activeProduct.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(activeProduct.getId()))
                .andExpect(jsonPath("$.name").value("Detail Item"))
                .andExpect(jsonPath("$.price").value(199.99))
                .andExpect(jsonPath("$.brand").value("ZZ Detail Brand"))
                .andExpect(jsonPath("$.categoryId").value(category.getId()))
                .andExpect(jsonPath("$.categoryName").value(category.getName()))
                .andExpect(jsonPath("$.imageUrl").value(activeProduct.getImageUrl()))
                .andExpect(jsonPath("$.avgRating").value(4.25))
                .andExpect(jsonPath("$.ratingCount").value(20))
                .andExpect(jsonPath("$.stock").value(15))
                .andExpect(jsonPath("$.description").value("Test description for Detail Item"))
                .andExpect(jsonPath("$.viewCount").value(150))
                .andExpect(jsonPath("$.purchaseCount").value(42))
                .andExpect(jsonPath("$.createdAt").isNotEmpty());

        // 404 for missing ID
        mockMvc.perform(get("/api/products/999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", containsString("Product not found")));

        // 404 for inactive product
        mockMvc.perform(get("/api/products/" + inactiveProduct.getId()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", containsString("Product not found")));

        // 400 for non-numeric ID
        mockMvc.perform(get("/api/products/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Invalid parameter")));
    }

    @Test
    @DisplayName("Brands: sorted distinct brands among active products, restricted by categoryId")
    void getBrands_returnsSortedDistinctBrands_optionallyRestrictedByCategory() throws Exception {
        MvcResult allBrandsResult = mockMvc.perform(get("/api/products/brands"))
                .andExpect(status().isOk())
                .andReturn();

        List<String> allBrands = objectMapper.readValue(
                allBrandsResult.getResponse().getContentAsString(),
                objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)
        );

        assertThat(allBrands).isNotEmpty();
        assertThat(allBrands).doesNotContainNull();
        assertThat(allBrands).doesNotHaveDuplicates();

        // Check that starting letters are non-decreasing
        for (int i = 0; i < allBrands.size() - 1; i++) {
            char first1 = Character.toLowerCase(allBrands.get(i).charAt(0));
            char first2 = Character.toLowerCase(allBrands.get(i + 1).charAt(0));
            assertThat(first1).isLessThanOrEqualTo(first2);
        }

        // Category-restricted brands (Category 4: Footwear)
        MvcResult catBrandsResult = mockMvc.perform(get("/api/products/brands?categoryId=4"))
                .andExpect(status().isOk())
                .andReturn();
        List<String> catBrands = objectMapper.readValue(
                catBrandsResult.getResponse().getContentAsString(),
                objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)
        );
        assertThat(catBrands).contains("Adidas", "Clarks", "Nike", "Puma", "Red Tape", "Reebok");
        assertThat(catBrands).isSortedAccordingTo(String.CASE_INSENSITIVE_ORDER);
        assertThat(catBrands).doesNotHaveDuplicates();
    }

    @Test
    @DisplayName("Endpoints work with garbage Authorization header (anonymous fallback)")
    void endpoints_workWithGarbageAuthorizationHeader() throws Exception {
        Long existingId = productRepository.findAll().getFirst().getId();

        mockMvc.perform(get("/api/products").header(HttpHeaders.AUTHORIZATION, "Bearer totally-invalid-token-12345"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/products/" + existingId).header(HttpHeaders.AUTHORIZATION, "Bearer totally-invalid-token-12345"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/products/brands").header(HttpHeaders.AUTHORIZATION, "Bearer totally-invalid-token-12345"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("N+1 guard: listing one page of 12 products runs at most 2 SQL statements (data + count)")
    void listProducts_runsAtMostTwoQueries() throws Exception {
        entityManager.flush();
        entityManager.clear();

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics stats = sessionFactory.getStatistics();
        stats.setStatisticsEnabled(true);
        stats.clear();

        mockMvc.perform(get("/api/products?page=0&size=12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(12)));

        long executedStatements = stats.getPrepareStatementCount();
        assertThat(executedStatements)
                .as("Listing a page of products should execute at most 2 queries: count + joined products/categories")
                .isLessThanOrEqualTo(2L);
    }
}
