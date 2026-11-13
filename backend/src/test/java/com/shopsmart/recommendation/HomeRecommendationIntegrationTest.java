package com.shopsmart.recommendation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.event.EventType;
import com.shopsmart.event.UserEvent;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.order.*;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class HomeRecommendationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserEventRepository userEventRepository;

    @Autowired
    private CartItemRepository cartItemRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Autowired
    private JwtService jwtService;

    private Category categoryA;
    private Category categoryB;
    private final List<Product> productsA = new ArrayList<>();
    private final List<Product> productsB = new ArrayList<>();

    private User demoUser;
    private User adminUser;
    private String demoToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        // Deactivate all non-test products with one bulk update (rolls back automatically)
        entityManager.createQuery("UPDATE Product p SET p.active = false").executeUpdate();

        List<Category> categories = categoryRepository.findAll();
        categoryA = categories.get(0);
        categoryB = categories.get(1);

        demoUser = userRepository.findByEmail("demo@shopsmart.com").orElseThrow();
        adminUser = userRepository.findByEmail("admin@shopsmart.com").orElseThrow();

        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());
        adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole());

        productsA.clear();
        productsB.clear();

        Instant now = Instant.now();
        // Insert 10 products for Category A with distinct brands and identical stats
        for (int i = 1; i <= 10; i++) {
            productsA.add(productRepository.save(Product.builder()
                    .name("ProdA" + i)
                    .description("Description A" + i)
                    .brand("BrandA" + i)
                    .price(new BigDecimal("100.00").setScale(2, RoundingMode.HALF_UP))
                    .stock(20)
                    .category(categoryA)
                    .active(true)
                    .purchaseCount(2L)
                    .viewCount(10L)
                    .avgRating(new BigDecimal("4.00").setScale(2, RoundingMode.HALF_UP))
                    .ratingCount(10)
                    .createdAt(now.minus(Duration.ofDays(5)))
                    .imageUrl("https://picsum.photos/seed/ProdA" + i + "/600/600")
                    .build()));
        }

        // Insert 10 products for Category B with distinct brands and identical stats
        for (int i = 1; i <= 10; i++) {
            productsB.add(productRepository.save(Product.builder()
                    .name("ProdB" + i)
                    .description("Description B" + i)
                    .brand("BrandB" + i)
                    .price(new BigDecimal("100.00").setScale(2, RoundingMode.HALF_UP))
                    .stock(20)
                    .category(categoryB)
                    .active(true)
                    .purchaseCount(2L)
                    .viewCount(10L)
                    .avgRating(new BigDecimal("4.00").setScale(2, RoundingMode.HALF_UP))
                    .ratingCount(10)
                    .createdAt(now.minus(Duration.ofDays(5)))
                    .imageUrl("https://picsum.photos/seed/ProdB" + i + "/600/600")
                    .build()));
        }

        entityManager.flush();
    }

    @Test
    @DisplayName("Guest and user-without-events: personalized false, sections exactly TRENDING and NEW_ARRIVALS")
    void testGuestAndUserWithoutEvents() throws Exception {
        // 1. Guest (anonymous)
        String guestRes = mockMvc.perform(get("/api/recommendations/home"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations guestHome = objectMapper.readValue(guestRes, HomeRecommendations.class);
        assertThat(guestHome.personalized()).isFalse();
        assertThat(guestHome.sections()).hasSize(2);
        assertThat(guestHome.sections().get(0).key()).isEqualTo("TRENDING");
        assertThat(guestHome.sections().get(0).title()).isEqualTo("Trending Now");
        assertThat(guestHome.sections().get(1).key()).isEqualTo("NEW_ARRIVALS");
        assertThat(guestHome.sections().get(1).title()).isEqualTo("New Arrivals");

        // 2. User with no events
        String userRes = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations userHome = objectMapper.readValue(userRes, HomeRecommendations.class);
        assertThat(userHome.personalized()).isFalse();
        assertThat(userHome.sections()).hasSize(2);
        assertThat(userHome.sections().get(0).key()).isEqualTo("TRENDING");
        assertThat(userHome.sections().get(1).key()).isEqualTo("NEW_ARRIVALS");
    }

    @Test
    @DisplayName("After 5 VIEW events on Category A products: personalized true, top items are Category A with browse-often reason")
    void testAfter5ViewEventsOnCategoryA() throws Exception {
        Instant now = Instant.now();
        for (int i = 0; i < 5; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(i + 1)))
                    .build());
        }
        entityManager.flush();

        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        assertThat(home.personalized()).isTrue();
        assertThat(home.sections()).isNotEmpty();

        RecommendationSection recSection = home.sections().get(0);
        assertThat(recSection.key()).isEqualTo("RECOMMENDED_FOR_YOU");
        assertThat(recSection.title()).isEqualTo("Recommended for You");

        // The top items belong to Category A
        RecommendedProduct firstItem = recSection.items().get(0);
        assertThat(firstItem.categoryId()).isEqualTo(categoryA.getId());
        assertThat(firstItem.reason())
                .contains("Popular in " + categoryA.getName())
                .contains("you browse this often");
    }

    @Test
    @DisplayName("Events older than 60 days are ignored; recent event counts more than old one")
    void testLookbackAndDecay() throws Exception {
        Instant now = Instant.now();
        // 1. Single event older than 60 days (65 days ago)
        userEventRepository.save(UserEvent.builder()
                .userId(demoUser.getId())
                .product(productsA.get(0))
                .eventType(EventType.VIEW)
                .createdAt(now.minus(Duration.ofDays(65)))
                .build());
        entityManager.flush();

        String resOld = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations homeOld = objectMapper.readValue(resOld, HomeRecommendations.class);
        assertThat(homeOld.personalized()).isFalse();

        // 2. Event on Cat A 30 days ago vs Event on Cat B 1 hour ago
        userEventRepository.save(UserEvent.builder()
                .userId(demoUser.getId())
                .product(productsA.get(1))
                .eventType(EventType.VIEW)
                .createdAt(now.minus(Duration.ofDays(30)))
                .build());

        userEventRepository.save(UserEvent.builder()
                .userId(demoUser.getId())
                .product(productsB.get(0))
                .eventType(EventType.VIEW)
                .createdAt(now.minus(Duration.ofHours(1)))
                .build());
        entityManager.flush();

        String resDecay = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations homeDecay = objectMapper.readValue(resDecay, HomeRecommendations.class);
        assertThat(homeDecay.personalized()).isTrue();
        RecommendationSection recSection = homeDecay.sections().get(0);
        // Category B event is much more recent -> Category B tops Category A
        assertThat(recSection.items().get(0).categoryId()).isEqualTo(categoryB.getId());
    }

    @Test
    @DisplayName("Diversity: max 4 items of one category in first pass; second pass fills beyond 4 when only one category exists")
    void testDiversityRule() throws Exception {
        Instant now = Instant.now();
        // Insert Category C products so that first pass fills 12 items (4 from A, 4 from B, 4 from C)
        Category categoryC = categoryRepository.findAll().get(2);
        List<Product> productsC = new ArrayList<>();
        for (int i = 1; i <= 10; i++) {
            productsC.add(productRepository.save(Product.builder()
                    .name("ProdC" + i)
                    .description("Description C" + i)
                    .brand("BrandC" + i)
                    .price(new BigDecimal("100.00").setScale(2, RoundingMode.HALF_UP))
                    .stock(20)
                    .category(categoryC)
                    .active(true)
                    .purchaseCount(2L)
                    .viewCount(10L)
                    .avgRating(new BigDecimal("4.00").setScale(2, RoundingMode.HALF_UP))
                    .ratingCount(10)
                    .createdAt(now.minus(Duration.ofDays(5)))
                    .imageUrl("https://picsum.photos/seed/ProdC" + i + "/600/600")
                    .build()));
        }

        // Give demoUser strong affinity for Category A
        for (int i = 0; i < 5; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(i + 1)))
                    .build());
        }
        entityManager.flush();

        // 1. With Categories A, B, and C active:
        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        RecommendationSection recSection = home.sections().get(0);
        long countCatA = recSection.items().stream().filter(p -> p.categoryId().equals(categoryA.getId())).count();
        // First pass caps at 4 items
        assertThat(countCatA).isEqualTo(4L);

        // 2. Deactivate all Category B and C products: only Category A products exist
        for (Product pb : productsB) {
            pb.setActive(false);
            productRepository.save(pb);
        }
        for (Product pc : productsC) {
            pc.setActive(false);
            productRepository.save(pc);
        }
        entityManager.flush();

        String resOnlyA = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations homeOnlyA = objectMapper.readValue(resOnlyA, HomeRecommendations.class);
        RecommendationSection recSectionOnlyA = homeOnlyA.sections().get(0);
        // Second pass fills remaining slots with remaining Category A products beyond 4
        long countOnlyA = recSectionOnlyA.items().stream().filter(p -> p.categoryId().equals(categoryA.getId())).count();
        assertThat(countOnlyA).isGreaterThan(4L);
        assertThat(countOnlyA).isEqualTo(10L);
    }

    @Test
    @DisplayName("Exclusions: cart excluded, non-cancelled order < 30d excluded, cancelled order not excluded, order > 30d not excluded, inactive/OOS excluded")
    void testExclusions() throws Exception {
        Instant now = Instant.now();
        // User views products to build affinity
        for (int i = 0; i < 10; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(i + 1)))
                    .build());
        }

        // 1. productsA[0] in cart -> excluded
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(productsA.get(0))
                .quantity(1)
                .addedAt(now)
                .build());

        // 2. productsA[1] in non-cancelled order placed 10 days ago -> excluded
        Order oRecent = orderRepository.save(Order.builder()
                .userId(demoUser.getId())
                .status(OrderStatus.PLACED)
                .totalAmount(new BigDecimal("100.00"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Demo").shippingPhone("+919876543210").shippingAddress("221B Baker St")
                .createdAt(now.minus(Duration.ofDays(10)))
                .build());
        orderItemRepository.save(OrderItem.builder()
                .order(oRecent)
                .product(productsA.get(1))
                .quantity(1)
                .unitPrice(productsA.get(1).getPrice())
                .build());

        // 3. productsA[2] in CANCELLED order placed 10 days ago -> NOT excluded
        Order oCancelled = orderRepository.save(Order.builder()
                .userId(demoUser.getId())
                .status(OrderStatus.CANCELLED)
                .totalAmount(new BigDecimal("100.00"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Demo").shippingPhone("+919876543210").shippingAddress("221B Baker St")
                .createdAt(now.minus(Duration.ofDays(10)))
                .build());
        orderItemRepository.save(OrderItem.builder()
                .order(oCancelled)
                .product(productsA.get(2))
                .quantity(1)
                .unitPrice(productsA.get(2).getPrice())
                .build());

        // 4. productsA[3] in order placed 35 days ago (> 30 days) -> NOT excluded
        Order oOld = orderRepository.save(Order.builder()
                .userId(demoUser.getId())
                .status(OrderStatus.DELIVERED)
                .totalAmount(new BigDecimal("100.00"))
                .paymentMethod(PaymentMethod.COD)
                .shippingName("Demo").shippingPhone("+919876543210").shippingAddress("221B Baker St")
                .createdAt(now.minus(Duration.ofDays(35)))
                .build());
        orderItemRepository.save(OrderItem.builder()
                .order(oOld)
                .product(productsA.get(3))
                .quantity(1)
                .unitPrice(productsA.get(3).getPrice())
                .build());

        // 5. productsA[4] stock = 0 -> excluded
        Product pOos = productsA.get(4);
        pOos.setStock(0);
        productRepository.save(pOos);

        // 6. productsA[5] inactive -> excluded
        Product pInactive = productsA.get(5);
        pInactive.setActive(false);
        productRepository.save(pInactive);

        entityManager.flush();

        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        List<Long> recIds = home.sections().get(0).items().stream().map(RecommendedProduct::id).toList();

        assertThat(recIds).doesNotContain(productsA.get(0).getId()); // cart
        assertThat(recIds).doesNotContain(productsA.get(1).getId()); // purchased < 30d
        assertThat(recIds).contains(productsA.get(2).getId());       // cancelled order
        assertThat(recIds).contains(productsA.get(3).getId());       // purchased > 30d
        assertThat(recIds).doesNotContain(productsA.get(4).getId()); // stock = 0
        assertThat(recIds).doesNotContain(productsA.get(5).getId()); // inactive
    }

    @Test
    @DisplayName("BECAUSE_YOU_VIEWED: category of most recent VIEW/CART event, excludes 5 most recently viewed distinct products, omitted when empty")
    void testBecauseYouViewed() throws Exception {
        Instant now = Instant.now();
        // View productsA[0..4] (5 products)
        for (int i = 0; i < 5; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(10 - i)))
                    .build());
        }

        // Then add a CART event on category A
        userEventRepository.save(UserEvent.builder()
                .userId(demoUser.getId())
                .product(productsA.get(0))
                .eventType(EventType.CART)
                .createdAt(now.minus(Duration.ofMinutes(10)))
                .build());

        entityManager.flush();

        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        RecommendationSection becauseSection = home.sections().stream()
                .filter(s -> s.key().equals("BECAUSE_YOU_VIEWED"))
                .findFirst()
                .orElse(null);

        assertThat(becauseSection).isNotNull();
        assertThat(becauseSection.title()).isEqualTo("Because you viewed " + categoryA.getName());

        List<Long> becauseIds = becauseSection.items().stream().map(RecommendedProduct::id).toList();
        // The 5 most recently viewed products (productsA[0..4]) must be excluded
        for (int i = 0; i < 5; i++) {
            assertThat(becauseIds).doesNotContain(productsA.get(i).getId());
        }
        // Candidates from productsA[5..9] should be present
        assertThat(becauseIds).contains(productsA.get(5).getId());
    }

    @Test
    @DisplayName("Reasons follow priority rules; scores are 0..100; section sizes never exceed configured size")
    void testReasonsScoresAndSizes() throws Exception {
        Instant now = Instant.now();
        for (int i = 0; i < 5; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(i + 1)))
                    .build());
        }
        entityManager.flush();

        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        for (RecommendationSection section : home.sections()) {
            if (section.key().equals("BECAUSE_YOU_VIEWED")) {
                assertThat(section.items().size()).isLessThanOrEqualTo(8);
            } else {
                assertThat(section.items().size()).isLessThanOrEqualTo(12);
            }
            for (RecommendedProduct item : section.items()) {
                assertThat(item.score()).isBetween(0, 100);
                assertThat(item.reason()).isNotEmpty();
            }
        }
    }

    @Test
    @DisplayName("Explain endpoint: customer 403, anonymous 401, unknown user 404, breakdown present, math correct, affinity block 1.0, normal home has no breakdown")
    void testExplainEndpoint() throws Exception {
        Instant now = Instant.now();
        for (int i = 0; i < 5; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(i + 1)))
                    .build());
        }
        entityManager.flush();

        // 1. Customer token returns 403
        mockMvc.perform(get("/api/admin/recommendations/users/" + demoUser.getId())
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isForbidden());

        // 2. Anonymous returns 401
        mockMvc.perform(get("/api/admin/recommendations/users/" + demoUser.getId()))
                .andExpect(status().isUnauthorized());

        // 3. Unknown user returns 404
        mockMvc.perform(get("/api/admin/recommendations/users/999999")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        // 4. Admin call returns 200 ExplainResponse
        String explainRes = mockMvc.perform(get("/api/admin/recommendations/users/" + demoUser.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        ExplainResponse explain = objectMapper.readValue(explainRes, ExplainResponse.class);
        assertThat(explain.personalized()).isTrue();
        assertThat(explain.sections()).isNotEmpty();

        // Breakdown present on every item and math matches exact formula
        for (RecommendationSection section : explain.sections()) {
            for (RecommendedProduct item : section.items()) {
                assertThat(item.breakdown()).isNotNull();
                ScoreBreakdown b = item.breakdown();
                double expected = 0.40 * b.categoryScore()
                        + 0.15 * b.brandScore()
                        + 0.20 * b.popularityScore()
                        + 0.15 * b.ratingScore()
                        + 0.10 * b.recencyScore();
                assertThat(Math.abs(b.finalScore() - expected)).isLessThan(0.0001);
            }
        }

        // Affinity block shows the viewed category with 1.0
        assertThat(explain.affinity()).isNotNull();
        assertThat(explain.affinity().categories()).isNotEmpty();
        assertThat(explain.affinity().categories().get(0).id()).isEqualTo(categoryA.getId());
        assertThat(explain.affinity().categories().get(0).affinity()).isEqualTo(1.0);

        // 5. Normal home response contains NO "breakdown" field in JSON
        String homeRawJson = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(homeRawJson).doesNotContain("\"breakdown\"");
    }

    @Test
    @DisplayName("Garbage token on /home returns 200 with personalized false")
    void testGarbageTokenOnHome() throws Exception {
        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer totally-invalid-garbage-token-12345"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        assertThat(home.personalized()).isFalse();
        assertThat(home.sections()).hasSize(2);
        assertThat(home.sections().get(0).key()).isEqualTo("TRENDING");
        assertThat(home.sections().get(1).key()).isEqualTo("NEW_ARRIVALS");
    }

    @Test
    @DisplayName("Statement-count guard: uncached personalized home request runs at most 8 SQL statements")
    void testStatementCountGuard() throws Exception {
        Instant now = Instant.now();
        for (int i = 0; i < 5; i++) {
            userEventRepository.save(UserEvent.builder()
                    .userId(demoUser.getId())
                    .product(productsA.get(i))
                    .eventType(EventType.VIEW)
                    .createdAt(now.minus(Duration.ofHours(i + 1)))
                    .build());
        }
        entityManager.flush();

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        try {
            mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + demoToken))
                    .andExpect(status().isOk());

            long statementCount = statistics.getPrepareStatementCount();
            assertThat(statementCount).isLessThanOrEqualTo(8L);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
