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
import jakarta.persistence.EntityManager;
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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ReviewIntegrationTest {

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

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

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
        reviewRepository.deleteAll();
    }

    private Product createProduct(String name, boolean active, BigDecimal avgRating, int ratingCount) {
        return productRepository.save(Product.builder()
                .name(name)
                .description("Review Test Description for " + name)
                .price(new BigDecimal("199.99"))
                .stock(50)
                .purchaseCount(0)
                .viewCount(0)
                .avgRating(avgRating.setScale(2, RoundingMode.HALF_UP))
                .ratingCount(ratingCount)
                .brand("ReviewBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
    }

    @Test
    @DisplayName("Create review returns 201 and valid ReviewResponse fields")
    void createReview_success_returns201AndValidFields() throws Exception {
        Product p = createProduct("Review Item 1", true, new BigDecimal("4.00"), 10);

        ReviewRequest request = new ReviewRequest(5, "  Superb product! Highly recommended.  ");

        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.userName").value(demoUser.getName()))
                .andExpect(jsonPath("$.rating").value(5))
                .andExpect(jsonPath("$.comment").value("Superb product! Highly recommended."))
                .andExpect(jsonPath("$.createdAt").isNotEmpty());

        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.09"));
        assertThat(reloaded.getRatingCount()).isEqualTo(11);
    }

    @Test
    @DisplayName("Product with avg 4.00 and count 10 reviewed with 5 becomes 4.09, 11; second review of 1 makes it 3.83, 12")
    void createReview_ratingFormulas_twoConsecutiveReviews() throws Exception {
        Product p = createProduct("Review Formula Item", true, new BigDecimal("4.00"), 10);

        // 1st review: demoUser gives 5 -> avg becomes 4.09, count becomes 11
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Five stars"))))
                .andExpect(status().isCreated());

        Product step1 = productRepository.findById(p.getId()).orElseThrow();
        assertThat(step1.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.09"));
        assertThat(step1.getRatingCount()).isEqualTo(11);

        // 2nd review: adminUser gives 1 -> (4.09 * 11 + 1) / 12 = 45.99 / 12 = 3.8325 -> 3.83, count becomes 12
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(1, "One star"))))
                .andExpect(status().isCreated());

        Product step2 = productRepository.findById(p.getId()).orElseThrow();
        assertThat(step2.getAvgRating()).isEqualByComparingTo(new BigDecimal("3.83"));
        assertThat(step2.getRatingCount()).isEqualTo(12);
    }

    @Test
    @DisplayName("Product with count 0 gets avg equal to the first rating and count 1")
    void createReview_firstReviewOnUnratedProduct() throws Exception {
        Product p = createProduct("Unrated Item", true, BigDecimal.ZERO, 0);

        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(4, "First review!"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(4));

        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.00"));
        assertThat(reloaded.getRatingCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("Updating a review from 5 to 3 applies update formula without changing count")
    void updateReview_appliesUpdateFormula() throws Exception {
        Product p = createProduct("Update Formula Item", true, new BigDecimal("4.00"), 10);

        // First create review with 5 -> avg becomes 4.09, count becomes 11
        String postRes = mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Initial review"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        ReviewResponse created = objectMapper.readValue(postRes, ReviewResponse.class);

        Product intermediate = productRepository.findById(p.getId()).orElseThrow();
        assertThat(intermediate.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.09"));
        assertThat(intermediate.getRatingCount()).isEqualTo(11);

        // Update review from 5 to 3 -> (4.09 * 11 - 5 + 3) / 11 = 42.99 / 11 = 3.90818 -> 3.91, count stays 11
        mockMvc.perform(put("/api/reviews/" + created.id())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(3, "Downgraded to 3"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(created.id()))
                .andExpect(jsonPath("$.rating").value(3))
                .andExpect(jsonPath("$.comment").value("Downgraded to 3"));

        Product updated = productRepository.findById(p.getId()).orElseThrow();
        assertThat(updated.getAvgRating()).isEqualByComparingTo(new BigDecimal("3.91"));
        assertThat(updated.getRatingCount()).isEqualTo(11);
    }

    @Test
    @DisplayName("Seeded-style product (avg 4.35, count 18, no review rows) reviewed with 5 becomes 4.38 and 19")
    void createReview_seededStyleProduct_updatedCorrectly() throws Exception {
        Product p = createProduct("Seeded Style Item", true, new BigDecimal("4.35"), 18);

        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Great seed product"))))
                .andExpect(status().isCreated());

        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.38"));
        assertThat(reloaded.getRatingCount()).isEqualTo(19);
    }

    @Test
    @DisplayName("Duplicate review by the same user returns 409 and counters remain unchanged")
    void createReview_duplicateReview_returns409AndLeavesCountersUnchanged() throws Exception {
        Product p = createProduct("Duplicate Review Item", true, new BigDecimal("4.00"), 10);

        // First review: 201
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Initial review"))))
                .andExpect(status().isCreated());

        // Second review by same user: 409 Conflict
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(4, "Second attempt"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("You have already reviewed this product"));

        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getAvgRating()).isEqualByComparingTo(new BigDecimal("4.09"));
        assertThat(reloaded.getRatingCount()).isEqualTo(11);
    }

    @Test
    @DisplayName("Validation 400s: rating 0, 6, missing, and comment > 1000 characters")
    void createReview_validationErrors() throws Exception {
        Product p = createProduct("Validation Test Product", true, new BigDecimal("4.00"), 5);

        // Rating 0
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":0,\"comment\":\"test\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("rating")));

        // Rating 6
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":6,\"comment\":\"test\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("rating")));

        // Rating missing
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"comment\":\"missing rating\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("rating")));

        // Comment of 1001 characters
        String longComment = "a".repeat(1001);
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, longComment))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("comment")));
    }

    @Test
    @DisplayName("Whitespace-only comment becomes null in response and DB")
    void createReview_blankComment_becomesNull() throws Exception {
        Product p = createProduct("Blank Comment Product", true, new BigDecimal("4.00"), 5);

        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":4,\"comment\":\"   \"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.comment").value(nullValue()));

        Review review = reviewRepository.findByUserIdAndProductId(demoUser.getId(), p.getId()).orElseThrow();
        assertThat(review.getComment()).isNull();
    }

    @Test
    @DisplayName("Unknown and inactive product return 404 on both GET and POST")
    void unknownAndInactiveProduct_return404OnGetAndPost() throws Exception {
        Product inactiveProduct = createProduct("Inactive Product", false, new BigDecimal("4.00"), 5);

        // GET unknown product
        mockMvc.perform(get("/api/products/999999/reviews"))
                .andExpect(status().isNotFound());

        // POST unknown product
        mockMvc.perform(post("/api/products/999999/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Test"))))
                .andExpect(status().isNotFound());

        // GET inactive product
        mockMvc.perform(get("/api/products/" + inactiveProduct.getId() + "/reviews"))
                .andExpect(status().isNotFound());

        // POST inactive product
        mockMvc.perform(post("/api/products/" + inactiveProduct.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Test"))))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Editing someone else's review returns 404, unknown review id returns 404 on PUT")
    void updateReview_forbiddenOrUnknown_returns404() throws Exception {
        Product p = createProduct("Edit Authorization Product", true, new BigDecimal("4.00"), 5);

        // demoUser creates review
        String postRes = mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(4, "Demo's review"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        ReviewResponse created = objectMapper.readValue(postRes, ReviewResponse.class);

        // adminUser tries to edit demoUser's review -> 404
        mockMvc.perform(put("/api/reviews/" + created.id())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Admin trying to edit"))))
                .andExpect(status().isNotFound());

        // Unknown review ID on PUT -> 404
        mockMvc.perform(put("/api/reviews/999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "Unknown id edit"))))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Anonymous POST and PUT return 401")
    void anonymousRequests_return401() throws Exception {
        Product p = createProduct("Anonymous Auth Product", true, new BigDecimal("4.00"), 5);

        // POST without token
        mockMvc.perform(post("/api/products/" + p.getId() + "/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "No token"))))
                .andExpect(status().isUnauthorized());

        // PUT without token
        mockMvc.perform(put("/api/reviews/123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewRequest(5, "No token"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET works without token, paginates, is newest first, and shows userName")
    void getReviews_public_paginatesAndOrdersNewestFirst() throws Exception {
        Product p = createProduct("Public Reviews Product", true, new BigDecimal("4.00"), 2);

        // Review 1 by demoUser (older)
        Review r1 = reviewRepository.save(Review.builder()
                .user(demoUser)
                .product(p)
                .rating((short) 4)
                .comment("Older review")
                .createdAt(Instant.now().minus(Duration.ofHours(2)))
                .build());

        // Review 2 by adminUser (newer)
        Review r2 = reviewRepository.save(Review.builder()
                .user(adminUser)
                .product(p)
                .rating((short) 5)
                .comment("Newer review")
                .createdAt(Instant.now().minus(Duration.ofHours(1)))
                .build());

        mockMvc.perform(get("/api/products/" + p.getId() + "/reviews?page=0&size=10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content", hasSize(2)))
                // Newest first -> r2 first
                .andExpect(jsonPath("$.content[0].id").value(r2.getId()))
                .andExpect(jsonPath("$.content[0].userName").value(adminUser.getName()))
                .andExpect(jsonPath("$.content[0].rating").value(5))
                .andExpect(jsonPath("$.content[0].comment").value("Newer review"))
                // Older second -> r1 second
                .andExpect(jsonPath("$.content[1].id").value(r1.getId()))
                .andExpect(jsonPath("$.content[1].userName").value(demoUser.getName()))
                .andExpect(jsonPath("$.content[1].rating").value(4))
                .andExpect(jsonPath("$.content[1].comment").value("Older review"));
    }

    @Test
    @DisplayName("GET query parameter validation: size=0, size=51, page=-1 return 400")
    void getReviews_paginationValidation_returns400() throws Exception {
        Product p = createProduct("Pagination Validation Product", true, new BigDecimal("4.00"), 5);

        // size=0 -> 400
        mockMvc.perform(get("/api/products/" + p.getId() + "/reviews?size=0"))
                .andExpect(status().isBadRequest());

        // size=51 -> 400
        mockMvc.perform(get("/api/products/" + p.getId() + "/reviews?size=51"))
                .andExpect(status().isBadRequest());

        // page=-1 -> 400
        mockMvc.perform(get("/api/products/" + p.getId() + "/reviews?page=-1"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("N+1 statistics test: listing 10 reviews runs at most 2 SQL statements (count + page with user)")
    void getReviews_avoidsNPlusOne_atMostTwoSqlStatements() throws Exception {
        Product p = createProduct("N+1 Check Product", true, new BigDecimal("4.00"), 10);

        List<User> reviewers = new ArrayList<>();
        for (int i = 1; i <= 10; i++) {
            User u = userRepository.save(User.builder()
                    .name("Reviewer " + i)
                    .email("reviewer" + i + "_" + System.currentTimeMillis() + "@test.com")
                    .passwordHash("password")
                    .role(Role.CUSTOMER)
                    .build());
            reviewers.add(u);

            reviewRepository.save(Review.builder()
                    .user(u)
                    .product(p)
                    .rating((short) ((i % 5) + 1))
                    .comment("Review comment " + i)
                    .createdAt(Instant.now().minus(Duration.ofMinutes(15 - i)))
                    .build());
        }

        entityManager.flush();
        entityManager.clear();

        SessionFactory sessionFactory = entityManagerFactory.unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        mockMvc.perform(get("/api/products/" + p.getId() + "/reviews?page=0&size=10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(10)))
                .andExpect(jsonPath("$.content[0].userName").isNotEmpty())
                .andExpect(jsonPath("$.content[9].userName").isNotEmpty());

        long statementCount = statistics.getPrepareStatementCount();
        assertThat(statementCount)
                .as("Listing one page of 10 reviews must run at most 2 SQL statements (count + page with user)")
                .isLessThanOrEqualTo(2L);
    }

    @Test
    @DisplayName("GET /api/reviews/mine returns the caller's own review")
    void getMyReview_returnsCallersOwnReview() throws Exception {
        Product p = createProduct("My Review Product", true, new BigDecimal("4.00"), 10);
        Review review = reviewRepository.save(Review.builder()
                .user(demoUser)
                .product(p)
                .rating((short) 5)
                .comment("Excellent product")
                .createdAt(Instant.now())
                .build());

        mockMvc.perform(get("/api/reviews/mine?productId=" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(review.getId()))
                .andExpect(jsonPath("$.userName").value(demoUser.getName()))
                .andExpect(jsonPath("$.rating").value(5))
                .andExpect(jsonPath("$.comment").value("Excellent product"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty());
    }

    @Test
    @DisplayName("GET /api/reviews/mine returns 204 No Content when user has no review")
    void getMyReview_noReview_returns204() throws Exception {
        Product p = createProduct("No Review Product", true, new BigDecimal("4.00"), 10);

        mockMvc.perform(get("/api/reviews/mine?productId=" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("GET /api/reviews/mine never returns another user's review")
    void getMyReview_anotherUsersReview_returns204() throws Exception {
        Product p = createProduct("Another User Review Product", true, new BigDecimal("4.00"), 10);
        reviewRepository.save(Review.builder()
                .user(adminUser)
                .product(p)
                .rating((short) 4)
                .comment("Admin review")
                .createdAt(Instant.now())
                .build());

        mockMvc.perform(get("/api/reviews/mine?productId=" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("GET /api/reviews/mine returns 204 when product is unknown")
    void getMyReview_unknownProduct_returns204() throws Exception {
        mockMvc.perform(get("/api/reviews/mine?productId=999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("GET /api/reviews/mine returns 400 when productId is missing or non-numeric")
    void getMyReview_missingOrNonNumericProductId_returns400() throws Exception {
        mockMvc.perform(get("/api/reviews/mine")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/reviews/mine?productId=not-a-number")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("GET /api/reviews/mine returns 401 for anonymous and garbage-token requests")
    void getMyReview_unauthorized_returns401() throws Exception {
        Product p = createProduct("Auth Check Product", true, new BigDecimal("4.00"), 10);

        mockMvc.perform(get("/api/reviews/mine?productId=" + p.getId()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/reviews/mine?productId=" + p.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer garbage.token.here"))
                .andExpect(status().isUnauthorized());
    }
}
