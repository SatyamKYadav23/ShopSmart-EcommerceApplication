package com.shopsmart.review;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import org.assertj.core.data.Offset;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Non-transactional integration test for ReviewService and ReviewController.
 *
 * This test class intentionally does NOT declare @Transactional at the class level because:
 * 1. Rule 22 in AGENT_RULES.md requires non-transactional testing of endpoint behaviour
 *    to verify real commit boundaries and ensure DTO projection does not suffer from LazyInitializationException.
 * 2. Multi-threaded concurrency testing requires real concurrent database transactions
 *    to verify that atomic updates (UPDATE products SET avg_rating = ..., rating_count = ...)
 *    prevent lost updates across independent database connections without interference
 *    from a shared test transaction.
 *
 * All state created during each test is reliably cleaned up in @AfterEach.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ReviewNonTransactionalTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ReviewRepository reviewRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    private User demoUser;
    private String demoToken;
    private Category category;

    private final List<Long> createdProductIds = new CopyOnWriteArrayList<>();
    private final List<Long> createdUserIds = new CopyOnWriteArrayList<>();

    private Long modifiedProductId;
    private BigDecimal originalAvgRating;
    private Integer originalRatingCount;

    @BeforeEach
    void setUp() {
        cleanUp();
        demoUser = userRepository.findByEmail("demo@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("demo@shopsmart.com not found"));
        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());
        category = categoryRepository.findAll().getFirst();
    }

    @AfterEach
    void tearDown() {
        cleanUp();
    }

    private void cleanUp() {
        reviewRepository.deleteAll();

        if (modifiedProductId != null) {
            productRepository.findById(modifiedProductId).ifPresent(p -> {
                p.setAvgRating(originalAvgRating);
                p.setRatingCount(originalRatingCount);
                productRepository.save(p);
            });
            modifiedProductId = null;
            originalAvgRating = null;
            originalRatingCount = null;
        }

        for (Long productId : createdProductIds) {
            try {
                productRepository.deleteById(productId);
            } catch (Exception ignored) {
            }
        }
        createdProductIds.clear();

        for (Long userId : createdUserIds) {
            try {
                userRepository.deleteById(userId);
            } catch (Exception ignored) {
            }
        }
        createdUserIds.clear();
    }

    private Product createProduct(String name, boolean active, BigDecimal avgRating, int ratingCount) {
        Product p = productRepository.save(Product.builder()
                .name(name)
                .description("Non-Tx Review Test Description for " + name)
                .price(new BigDecimal("99.99"))
                .stock(50)
                .purchaseCount(0)
                .viewCount(0)
                .avgRating(avgRating.setScale(2, RoundingMode.HALF_UP))
                .ratingCount(ratingCount)
                .brand("ReviewNonTxBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
        createdProductIds.add(p.getId());
        return p;
    }

    @Test
    @DisplayName("Committed happy path: create review, edit it, and verify committed product rating/count at each step")
    void committedHappyPath_createAndEditReview() throws Exception {
        Product p = createProduct("NonTx Happy Review Product", true, new BigDecimal("4.00"), 10);

        // 1. Create review with rating 5
        ReviewRequest createRequest = new ReviewRequest(5, "Committed review 5 stars");
        String createResponseJson = mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createRequest)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        ReviewResponse created = objectMapper.readValue(createResponseJson, ReviewResponse.class);

        // Verify committed product rating and count after create
        Product afterCreate = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterCreate.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.09"));
        assertThat(afterCreate.getRatingCount()).isEqualTo(11);

        // 2. Edit review with rating 3
        ReviewRequest updateRequest = new ReviewRequest(3, "Committed review updated to 3 stars");
        mockMvc.perform(put("/api/reviews/" + created.id())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(created.id()))
                .andExpect(jsonPath("$.rating").value(3))
                .andExpect(jsonPath("$.comment").value("Committed review updated to 3 stars"));

        // Verify committed product rating and count after update
        Product afterUpdate = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterUpdate.getAvgRating()).isEqualByComparingTo(new BigDecimal("3.91"));
        assertThat(afterUpdate.getRatingCount()).isEqualTo(11);
    }

    @Test
    @DisplayName("Concurrency: 5 temporary users each review the same product concurrently from 5 threads")
    void concurrentReviews_fromFiveThreads_noLostUpdates() throws Exception {
        Product p = createProduct("NonTx Concurrent Review Product", true, BigDecimal.ZERO, 0);

        int threadCount = 5;
        List<User> tempUsers = new ArrayList<>();
        List<String> tempTokens = new ArrayList<>();
        List<Integer> ratings = List.of(2, 3, 4, 5, 5); // sum = 19, mean = 3.80
        double exactMean = 19.0 / threadCount;

        for (int i = 0; i < threadCount; i++) {
            User tempUser = userRepository.save(User.builder()
                    .name("Reviewer Temp " + (i + 1))
                    .email("reviewertemp" + (i + 1) + "_" + System.currentTimeMillis() + "@test.com")
                    .passwordHash("password_hash")
                    .role(Role.CUSTOMER)
                    .build());
            createdUserIds.add(tempUser.getId());
            tempUsers.add(tempUser);
            tempTokens.add(jwtService.generateToken(tempUser.getId(), tempUser.getEmail(), tempUser.getRole()));
        }

        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CyclicBarrier barrier = new CyclicBarrier(threadCount);
        List<Callable<Integer>> tasks = new ArrayList<>();

        for (int i = 0; i < threadCount; i++) {
            final String token = tempTokens.get(i);
            final int rating = ratings.get(i);
            final String requestJson = objectMapper.writeValueAsString(new ReviewRequest(rating, "Concurrent review " + rating));

            tasks.add(() -> {
                barrier.await();
                return mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(requestJson))
                        .andReturn().getResponse().getStatus();
            });
        }

        List<Future<Integer>> futures = executor.invokeAll(tasks);
        executor.shutdown();
        assertThat(executor.awaitTermination(15, TimeUnit.SECONDS)).isTrue();

        for (Future<Integer> future : futures) {
            assertThat(future.get()).isEqualTo(201);
        }

        // Verify exactly 5 review rows exist in DB
        long reviewCount = reviewRepository.countByProductId(p.getId());
        assertThat(reviewCount).isEqualTo(5L);

        // Verify committed product rating_count rose by exactly 5
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getRatingCount()).isEqualTo(5);

        // Verify avg_rating is within 0.05 of exact mean (3.80)
        assertThat(reloaded.getAvgRating().doubleValue())
                .isCloseTo(exactMean, Offset.offset(0.05));
    }

    @Test
    @DisplayName("Non-transactional: create review as demo user, read it back with /mine, then delete and restore product in @AfterEach")
    void createReview_readBackWithMine_thenCleanUp() throws Exception {
        Product p = productRepository.findAll().getFirst();
        modifiedProductId = p.getId();
        originalAvgRating = p.getAvgRating();
        originalRatingCount = p.getRatingCount();

        ReviewRequest request = new ReviewRequest(5, "Demo user review for mine endpoint");
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(5))
                .andExpect(jsonPath("$.comment").value("Demo user review for mine endpoint"));

        mockMvc.perform(get("/api/reviews/mine?productId=" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userName").value(demoUser.getName()))
                .andExpect(jsonPath("$.rating").value(5))
                .andExpect(jsonPath("$.comment").value("Demo user review for mine endpoint"));
    }
}
