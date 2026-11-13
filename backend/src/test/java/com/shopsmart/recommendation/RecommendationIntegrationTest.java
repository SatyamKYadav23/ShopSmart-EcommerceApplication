package com.shopsmart.recommendation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class RecommendationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    private Category category1;
    private Category category2;

    @BeforeEach
    void setUp() {
        List<Category> categories = categoryRepository.findAll();
        category1 = categories.get(0);
        category2 = categories.get(1);
    }

    private Product createProduct(String name, String brand, Category category, BigDecimal price, int stock,
                                  boolean active, long purchaseCount, long viewCount, BigDecimal avgRating,
                                  int ratingCount, Instant createdAt) {
        return productRepository.save(Product.builder()
                .name(name)
                .description("Test Description for " + name)
                .price(price.setScale(2, RoundingMode.HALF_UP))
                .stock(stock)
                .brand(brand)
                .category(category)
                .active(active)
                .purchaseCount(purchaseCount)
                .viewCount(viewCount)
                .avgRating(avgRating.setScale(2, RoundingMode.HALF_UP))
                .ratingCount(ratingCount)
                .createdAt(createdAt)
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .build());
    }

    @Test
    @DisplayName("Trending: higher popularity and rating ranks above weaker; out-of-stock and inactive excluded; limit honoured")
    void trending_rankingAndFiltering() throws Exception {
        Instant now = Instant.now();
        // Product High: high popularity + high rating
        Product pHigh = createProduct("Trend High", "BrandTrendA", category1, new BigDecimal("100.00"), 20, true,
                2000L, 10000L, new BigDecimal("5.00"), 100, now.minus(Duration.ofDays(10)));

        // Product Low: lower popularity + lower rating
        Product pLow = createProduct("Trend Low", "BrandTrendA", category1, new BigDecimal("100.00"), 20, true,
                1500L, 8000L, new BigDecimal("3.00"), 5, now.minus(Duration.ofDays(10)));

        // Product Inactive: higher stats but inactive
        createProduct("Trend Inactive", "BrandTrendA", category1, new BigDecimal("100.00"), 20, false,
                5000L, 50000L, new BigDecimal("5.00"), 200, now.minus(Duration.ofDays(10)));

        // Product Out of Stock: higher stats but stock = 0
        createProduct("Trend OOS", "BrandTrendA", category1, new BigDecimal("100.00"), 0, true,
                5000L, 50000L, new BigDecimal("5.00"), 200, now.minus(Duration.ofDays(10)));

        String res = mockMvc.perform(get("/api/recommendations/trending?limit=10"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        List<RecommendedProduct> list = objectMapper.readValue(
                res,
                objectMapper.getTypeFactory().constructCollectionType(List.class, RecommendedProduct.class)
        );

        assertThat(list).isNotEmpty();
        // None should be inactive or out of stock
        assertThat(list).noneMatch(p -> p.name().equals("Trend Inactive") || p.name().equals("Trend OOS"));

        // Both pHigh and pLow should be present
        List<Long> ids = list.stream().map(RecommendedProduct::id).toList();
        assertThat(ids).contains(pHigh.getId(), pLow.getId());

        int indexHigh = ids.indexOf(pHigh.getId());
        int indexLow = ids.indexOf(pLow.getId());
        assertThat(indexHigh).isLessThan(indexLow);

        // Scores are 0..100 and in descending order
        for (int i = 0; i < list.size() - 1; i++) {
            assertThat(list.get(i).score()).isBetween(0, 100);
            assertThat(list.get(i).score()).isGreaterThanOrEqualTo(list.get(i + 1).score());
            assertThat(list.get(i).reason()).isEqualTo("Trending right now");
        }
    }

    @Test
    @DisplayName("Trending: limit honoured and invalid limits return 400")
    void trending_limitValidation() throws Exception {
        mockMvc.perform(get("/api/recommendations/trending?limit=3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)));

        mockMvc.perform(get("/api/recommendations/trending?limit=0"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/recommendations/trending?limit=51"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/recommendations/trending?limit=abc"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Trending: tie-breaking by purchaseCount descending, then id ascending")
    void trending_tieBreaking() throws Exception {
        Instant now = Instant.now();
        // Two products with identical popularity raw and rating -> identical score
        // Seed top raw is ~900. Set raw to 5000 so both are near top.
        // p1 has purchaseCount 1000, viewCount 0 (raw = 5000)
        // p2 has purchaseCount 998, viewCount 10 (raw = 5000)
        Product p1 = createProduct("Tie P1", "TieBrand", category1, new BigDecimal("50.00"), 10, true,
                1000L, 0L, new BigDecimal("4.00"), 10, now);
        Product p2 = createProduct("Tie P2", "TieBrand", category1, new BigDecimal("50.00"), 10, true,
                998L, 10L, new BigDecimal("4.00"), 10, now);

        String res = mockMvc.perform(get("/api/recommendations/trending?limit=50"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        List<RecommendedProduct> list = objectMapper.readValue(
                res,
                objectMapper.getTypeFactory().constructCollectionType(List.class, RecommendedProduct.class)
        );

        List<Long> ids = list.stream().map(RecommendedProduct::id).toList();
        int idx1 = ids.indexOf(p1.getId());
        int idx2 = ids.indexOf(p2.getId());

        assertThat(idx1).isNotEqualTo(-1);
        assertThat(idx2).isNotEqualTo(-1);
        assertThat(idx1).isLessThan(idx2);
    }

    @Test
    @DisplayName("New Arrivals: newest first, tie broken by rating, out-of-stock and inactive excluded, limit validated")
    void newArrivals_sortingAndFiltering() throws Exception {
        Instant now = Instant.now();

        Product pOlder = createProduct("Arrival Older", "ArrBrand", category1, new BigDecimal("50.00"), 10, true,
                0, 0, new BigDecimal("4.00"), 10, now.minus(Duration.ofDays(2)));

        Product pNewerLowerRating = createProduct("Arrival Newer Low", "ArrBrand", category1, new BigDecimal("50.00"), 10, true,
                0, 0, new BigDecimal("3.50"), 10, now.minus(Duration.ofHours(1)));

        Product pNewerHigherRating = createProduct("Arrival Newer High", "ArrBrand", category1, new BigDecimal("50.00"), 10, true,
                0, 0, new BigDecimal("4.80"), 10, now.minus(Duration.ofHours(1)));

        // Inactive and OOS excluded
        createProduct("Arrival Inactive", "ArrBrand", category1, new BigDecimal("50.00"), 10, false,
                0, 0, new BigDecimal("5.00"), 10, now);
        createProduct("Arrival OOS", "ArrBrand", category1, new BigDecimal("50.00"), 0, true,
                0, 0, new BigDecimal("5.00"), 10, now);

        String res = mockMvc.perform(get("/api/recommendations/new-arrivals?limit=50"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        List<RecommendedProduct> list = objectMapper.readValue(
                res,
                objectMapper.getTypeFactory().constructCollectionType(List.class, RecommendedProduct.class)
        );

        assertThat(list).noneMatch(p -> p.name().equals("Arrival Inactive") || p.name().equals("Arrival OOS"));

        List<Long> ids = list.stream().map(RecommendedProduct::id).toList();
        int idxNewHigh = ids.indexOf(pNewerHigherRating.getId());
        int idxNewLow = ids.indexOf(pNewerLowerRating.getId());
        int idxOlder = ids.indexOf(pOlder.getId());

        // Same timestamp: higher rating first
        assertThat(idxNewHigh).isLessThan(idxNewLow);
        // Newer timestamp before older timestamp
        assertThat(idxNewLow).isLessThan(idxOlder);

        for (RecommendedProduct p : list) {
            assertThat(p.reason()).isEqualTo("New arrival");
            assertThat(p.score()).isBetween(0, 100);
        }

        // Limit validation
        mockMvc.perform(get("/api/recommendations/new-arrivals?limit=0")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/recommendations/new-arrivals?limit=51")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/recommendations/new-arrivals?limit=abc")).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Similar: exact score maths, price band edges inclusive, excludes product itself, reasons, 404s")
    void similar_exactMathsAndEdgeCases() throws Exception {
        Instant now = Instant.now();
        // Target product: Cat1, Brand "TargetBrand", Price 100.00, rating 4.0, count 10
        Product target = createProduct("Target Item", "TargetBrand", category1, new BigDecimal("100.00"), 10, true,
                0, 0, new BigDecimal("4.00"), 10, now);

        // ratingCount = 0 gives bayesianAverage = 3.5, ratingScore = 0.70.
        // rating component = 0.1 * 0.70 = 0.07.

        // Candidate 1: Same category, same brand, inside price band (100.00)
        // score = 0.5 + 0.2 + 0.2 + 0.07 = 0.97 -> 97
        Product c1 = createProduct("C1 Full Match", "TargetBrand", category1, new BigDecimal("100.00"), 10, true,
                0, 0, BigDecimal.ZERO, 0, now);

        // Candidate 2: Same category, same brand, lower price band edge (70.00) -> diff 30.00 <= 30.00 (INCLUSIVE)
        // score = 0.5 + 0.2 + 0.2 + 0.07 = 0.97 -> 97
        Product c2 = createProduct("C2 Lower Edge", "TargetBrand", category1, new BigDecimal("70.00"), 10, true,
                0, 0, BigDecimal.ZERO, 0, now);

        // Candidate 3: Same category, same brand, upper price band edge (130.00) -> diff 30.00 <= 30.00 (INCLUSIVE)
        // score = 0.5 + 0.2 + 0.2 + 0.07 = 0.97 -> 97
        Product c3 = createProduct("C3 Upper Edge", "TargetBrand", category1, new BigDecimal("130.00"), 10, true,
                0, 0, BigDecimal.ZERO, 0, now);

        // Candidate 4: Same category, same brand, outside price band (135.00) -> diff 35.00 > 30.00
        // score = 0.5 + 0.2 + 0.0 + 0.07 = 0.77 -> 77
        Product c4 = createProduct("C4 Outside Price", "TargetBrand", category1, new BigDecimal("135.00"), 10, true,
                0, 0, BigDecimal.ZERO, 0, now);

        // Candidate 5: Same category, different brand, inside price band (100.00)
        // score = 0.5 + 0.0 + 0.2 + 0.07 = 0.77 -> 77
        Product c5 = createProduct("C5 Diff Brand", "OtherBrand", category1, new BigDecimal("100.00"), 10, true,
                0, 0, BigDecimal.ZERO, 0, now);

        // Candidate 6: Different category, same brand, inside price band (100.00)
        // score = 0.0 + 0.2 + 0.2 + 0.07 = 0.47 -> 47
        Product c6 = createProduct("C6 Diff Cat", "TargetBrand", category2, new BigDecimal("100.00"), 10, true,
                0, 0, BigDecimal.ZERO, 0, now);

        String res = mockMvc.perform(get("/api/recommendations/similar/" + target.getId() + "?limit=24"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        List<RecommendedProduct> list = objectMapper.readValue(
                res,
                objectMapper.getTypeFactory().constructCollectionType(List.class, RecommendedProduct.class)
        );

        // Never contains target product itself
        assertThat(list).noneMatch(p -> p.id().equals(target.getId()));

        RecommendedProduct r1 = list.stream().filter(p -> p.id().equals(c1.getId())).findFirst().orElseThrow();
        assertThat(r1.score()).isEqualTo(97);
        assertThat(r1.reason()).isEqualTo("More from TargetBrand");

        RecommendedProduct r2 = list.stream().filter(p -> p.id().equals(c2.getId())).findFirst().orElseThrow();
        assertThat(r2.score()).isEqualTo(97);
        assertThat(r2.reason()).isEqualTo("More from TargetBrand");

        RecommendedProduct r3 = list.stream().filter(p -> p.id().equals(c3.getId())).findFirst().orElseThrow();
        assertThat(r3.score()).isEqualTo(97);
        assertThat(r3.reason()).isEqualTo("More from TargetBrand");

        RecommendedProduct r4 = list.stream().filter(p -> p.id().equals(c4.getId())).findFirst().orElseThrow();
        assertThat(r4.score()).isEqualTo(77);
        assertThat(r4.reason()).isEqualTo("More from TargetBrand");

        RecommendedProduct r5 = list.stream().filter(p -> p.id().equals(c5.getId())).findFirst().orElseThrow();
        assertThat(r5.score()).isEqualTo(77);
        assertThat(r5.reason()).isEqualTo("Similar in " + category1.getName());

        RecommendedProduct r6 = list.stream().filter(p -> p.id().equals(c6.getId())).findFirst().orElseThrow();
        assertThat(r6.score()).isEqualTo(47);
        assertThat(r6.reason()).isEqualTo("More from TargetBrand");

        // 404 for missing and inactive product
        mockMvc.perform(get("/api/recommendations/similar/999999")).andExpect(status().isNotFound());

        Product inactiveTarget = createProduct("Inactive Target", "TargetBrand", category1, new BigDecimal("100.00"), 10, false,
                0, 0, new BigDecimal("4.00"), 10, now);
        mockMvc.perform(get("/api/recommendations/similar/" + inactiveTarget.getId())).andExpect(status().isNotFound());

        // Limit validation
        mockMvc.perform(get("/api/recommendations/similar/" + target.getId() + "?limit=0")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/recommendations/similar/" + target.getId() + "?limit=25")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/recommendations/similar/" + target.getId() + "?limit=xyz")).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("All three endpoints work anonymously and with a garbage Authorization header")
    void allThreeEndpoints_workAnonymouslyAndWithGarbageToken() throws Exception {
        Product p = createProduct("Auth Target", "TargetBrand", category1, new BigDecimal("100.00"), 10, true,
                0, 0, new BigDecimal("4.00"), 10, Instant.now());

        String garbageAuth = "Bearer this-is-an-invalid-garbage-jwt-token";

        // Anonymous
        mockMvc.perform(get("/api/recommendations/trending")).andExpect(status().isOk());
        mockMvc.perform(get("/api/recommendations/new-arrivals")).andExpect(status().isOk());
        mockMvc.perform(get("/api/recommendations/similar/" + p.getId())).andExpect(status().isOk());

        // Garbage token
        mockMvc.perform(get("/api/recommendations/trending").header(HttpHeaders.AUTHORIZATION, garbageAuth))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/recommendations/new-arrivals").header(HttpHeaders.AUTHORIZATION, garbageAuth))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/recommendations/similar/" + p.getId()).header(HttpHeaders.AUTHORIZATION, garbageAuth))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Statement-count guard: each endpoint runs at most 3 SQL statements")
    void statementCountGuard_atMostThreeSqlStatements() throws Exception {
        Product p = createProduct("Statement Count Target", "TargetBrand", category1, new BigDecimal("100.00"), 10, true,
                0, 0, new BigDecimal("4.00"), 10, Instant.now());

        SessionFactory sessionFactory = entityManagerFactory.unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);

        // Trending
        statistics.clear();
        mockMvc.perform(get("/api/recommendations/trending?limit=12"))
                .andExpect(status().isOk());
        assertThat(statistics.getPrepareStatementCount())
                .as("Trending should execute at most 3 statements")
                .isLessThanOrEqualTo(3L);

        // New Arrivals
        statistics.clear();
        mockMvc.perform(get("/api/recommendations/new-arrivals?limit=12"))
                .andExpect(status().isOk());
        assertThat(statistics.getPrepareStatementCount())
                .as("New Arrivals should execute at most 3 statements")
                .isLessThanOrEqualTo(3L);

        // Similar
        statistics.clear();
        mockMvc.perform(get("/api/recommendations/similar/" + p.getId() + "?limit=8"))
                .andExpect(status().isOk());
        assertThat(statistics.getPrepareStatementCount())
                .as("Similar should execute at most 3 statements")
                .isLessThanOrEqualTo(3L);
    }
}
