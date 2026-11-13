package com.shopsmart.recommendation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.cart.AddCartItemRequest;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.event.TrackEventRequest;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.order.OrderItemRepository;
import com.shopsmart.order.OrderRepository;
import com.shopsmart.order.PlaceOrderRequest;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.product.ProductRequest;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.CacheManager;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {"shopsmart.recommendation.cache-enabled=true"})
class RecommendationCacheTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private CacheManager cacheManager;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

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

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User userA;
    private User userB;
    private User adminUser;
    private String tokenA;
    private String tokenB;
    private String tokenAdmin;

    private Category catX;
    private Category catY;
    private final List<Long> createdProductIds = new ArrayList<>();
    private final List<Long> createdUserIds = new ArrayList<>();
    private final List<Long> createdOrderIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        clearAllCaches();

        List<Category> categories = categoryRepository.findAll();
        catX = categories.get(0);
        catY = categories.get(1);

        userA = createTestUser("cache.user.a." + System.currentTimeMillis() + "@example.com", Role.CUSTOMER);
        userB = createTestUser("cache.user.b." + System.currentTimeMillis() + "@example.com", Role.CUSTOMER);
        adminUser = userRepository.findByEmail("admin@shopsmart.com").orElseThrow();

        tokenA = jwtService.generateToken(userA.getId(), userA.getEmail(), userA.getRole());
        tokenB = jwtService.generateToken(userB.getId(), userB.getEmail(), userB.getRole());
        tokenAdmin = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole());
    }

    @AfterEach
    void tearDown() {
        clearAllCaches();

        for (Long orderId : createdOrderIds) {
            orderItemRepository.deleteAll(orderItemRepository.findByOrderId(orderId));
            orderRepository.deleteById(orderId);
        }
        createdOrderIds.clear();

        for (Long uId : createdUserIds) {
            cartItemRepository.deleteByUserId(uId);
            userEventRepository.deleteAll(userEventRepository.findByUserId(uId));
            userRepository.deleteById(uId);
        }
        createdUserIds.clear();

        for (Long pId : createdProductIds) {
            productRepository.deleteById(pId);
        }
        createdProductIds.clear();
    }

    private void clearAllCaches() {
        if (cacheManager.getCache(CacheConfig.HOME_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.HOME_RECS_CACHE).clear();
        }
        if (cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE).clear();
        }
    }

    private User createTestUser(String email, Role role) {
        User u = userRepository.save(User.builder()
                .name("Cache User")
                .email(email)
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(role)
                .createdAt(Instant.now())
                .build());
        createdUserIds.add(u.getId());
        return u;
    }

    private Product createProduct(String name, Category category, int stock) {
        Product p = productRepository.save(Product.builder()
                .name(name)
                .description("Test description")
                .brand("BrandTest")
                .price(new BigDecimal("100.00").setScale(2, RoundingMode.HALF_UP))
                .stock(stock)
                .category(category)
                .active(true)
                .purchaseCount(10L)
                .viewCount(50L)
                .avgRating(new BigDecimal("4.50").setScale(2, RoundingMode.HALF_UP))
                .ratingCount(20)
                .createdAt(Instant.now())
                .imageUrl("https://picsum.photos/seed/" + name + "/600/600")
                .build());
        createdProductIds.add(p.getId());
        return p;
    }

    @Test
    @DisplayName("Repeated home calls: second call runs 0 SQL statements; uncached runs <= 8; user isolation holds")
    void testRepeatedHomeCallsAndUserIsolation() throws Exception {
        Product pA = createProduct("ProdForA" + System.currentTimeMillis(), catX, 20);
        Product pB = createProduct("ProdForB" + System.currentTimeMillis(), catY, 20);

        // Send VIEW event for user A on pA
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(pA.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        // Send VIEW event for user B on pB
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(pB.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        try {
            // First call for user A: uncached (runs at most 8 statements)
            MvcResult resA1 = mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk())
                    .andReturn();

            long countFirstCall = statistics.getPrepareStatementCount();
            assertThat(countFirstCall).isGreaterThan(0L).isLessThanOrEqualTo(8L);

            statistics.clear();

            // Second call for user A: cached (runs 0 statements)
            MvcResult resA2 = mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk())
                    .andReturn();

            long countSecondCall = statistics.getPrepareStatementCount();
            assertThat(countSecondCall).isEqualTo(0L);
            assertThat(resA2.getResponse().getContentAsString()).isEqualTo(resA1.getResponse().getContentAsString());

            statistics.clear();

            // User isolation: call user B, gets user B's personalized recommendations
            MvcResult resB = mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + tokenB))
                    .andExpect(status().isOk())
                    .andReturn();

            HomeRecommendations homeA = objectMapper.readValue(resA1.getResponse().getContentAsString(), HomeRecommendations.class);
            HomeRecommendations homeB = objectMapper.readValue(resB.getResponse().getContentAsString(), HomeRecommendations.class);

            assertThat(homeA.sections().get(0).items().get(0).categoryId()).isEqualTo(catX.getId());
            assertThat(homeB.sections().get(0).items().get(0).categoryId()).isEqualTo(catY.getId());
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    @Test
    @DisplayName("New event for A evicts A's cache while B stays cached; deduplicated VIEW does not evict")
    void testEventEvictionAndDeduplication() throws Exception {
        Product pA1 = createProduct("ProdA1_" + System.currentTimeMillis(), catX, 20);
        Product pA2 = createProduct("ProdA2_" + System.currentTimeMillis(), catX, 20);
        Product pB = createProduct("ProdB_" + System.currentTimeMillis(), catY, 20);

        // Prime A and B
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(pA1.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(pB.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        // Cache home for both A and B
        mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
        mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        try {
            // Verify B is cached (0 queries)
            mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());
            assertThat(statistics.getPrepareStatementCount()).isEqualTo(0L);

            // New CART event for A
            mockMvc.perform(post("/api/events")
                            .header("Authorization", "Bearer " + tokenA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new TrackEventRequest(pA2.getId(), "CART"))))
                    .andExpect(status().isAccepted());

            statistics.clear();
            // B's cache entry must STILL be cached (0 queries)
            mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());
            assertThat(statistics.getPrepareStatementCount()).isEqualTo(0L);

            // A's cache entry was evicted -> next call runs queries
            statistics.clear();
            mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
            assertThat(statistics.getPrepareStatementCount()).isGreaterThan(0L);

            // A is now cached again
            statistics.clear();
            mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
            assertThat(statistics.getPrepareStatementCount()).isEqualTo(0L);

            // Send DEDUPLICATED VIEW event on pA1 (already viewed within 30m window)
            mockMvc.perform(post("/api/events")
                            .header("Authorization", "Bearer " + tokenA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new TrackEventRequest(pA1.getId(), "VIEW"))))
                    .andExpect(status().isAccepted());

            // A deduplicated VIEW must NOT evict -> call for A still runs 0 statements!
            statistics.clear();
            mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
            assertThat(statistics.getPrepareStatementCount()).isEqualTo(0L);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    @Test
    @DisplayName("Cart and Order eviction: cart add evicts; place order evicts; cancel order evicts")
    void testCartAndOrderEviction() throws Exception {
        Product p = createProduct("CartOrderProd_" + System.currentTimeMillis(), catX, 20);

        // View product
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        // Initial home call -> product is in recommendations
        String res1 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        HomeRecommendations home1 = objectMapper.readValue(res1, HomeRecommendations.class);
        List<Long> ids1 = home1.sections().get(0).items().stream().map(RecommendedProduct::id).toList();
        assertThat(ids1).contains(p.getId());

        // 1. Add to cart -> evicts user cache
        mockMvc.perform(post("/api/cart/items")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p.getId(), 1))))
                .andExpect(status().isOk());

        // Next home call immediately excludes carted product
        String res2 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        HomeRecommendations home2 = objectMapper.readValue(res2, HomeRecommendations.class);
        List<Long> ids2 = home2.sections().get(0).items().stream().map(RecommendedProduct::id).toList();
        assertThat(ids2).doesNotContain(p.getId());

        // 2. Place order -> evicts user cache
        PlaceOrderRequest orderReq = new PlaceOrderRequest("COD", "Test User", "+919876543210", "123 Street");
        String orderRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long orderId = objectMapper.readTree(orderRes).get("id").asLong();
        createdOrderIds.add(orderId);

        // Product is purchased -> remains excluded
        String res3 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        HomeRecommendations home3 = objectMapper.readValue(res3, HomeRecommendations.class);
        List<Long> ids3 = home3.sections().get(0).items().stream().map(RecommendedProduct::id).toList();
        assertThat(ids3).doesNotContain(p.getId());

        // 3. Cancel order -> evicts user cache
        mockMvc.perform(post("/api/orders/" + orderId + "/cancel")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        // Since order is cancelled, product is no longer excluded!
        String res4 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        HomeRecommendations home4 = objectMapper.readValue(res4, HomeRecommendations.class);
        List<Long> ids4 = home4.sections().get(0).items().stream().map(RecommendedProduct::id).toList();
        assertThat(ids4).contains(p.getId());
    }

    @Test
    @DisplayName("Admin product update or deactivation clears caches immediately")
    void testAdminProductUpdateOrDeactivationClearsCaches() throws Exception {
        Product p = createProduct("AdminEvictProd_" + System.currentTimeMillis(), catX, 20);

        // View product and cache home for user A
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        // Populate home and trending caches
        mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
        mockMvc.perform(get("/api/recommendations/trending")).andExpect(status().isOk());

        // Admin deactivates product via DELETE /api/products/{id}
        mockMvc.perform(delete("/api/products/" + p.getId())
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().isNoContent());

        // Cache was cleared immediately: deactivated product does NOT appear in next home or trending call
        String resHome = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        HomeRecommendations home = objectMapper.readValue(resHome, HomeRecommendations.class);
        assertThat(home.sections().get(0).items().stream().map(RecommendedProduct::id)).doesNotContain(p.getId());

        String resTrending = mockMvc.perform(get("/api/recommendations/trending"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(resTrending).doesNotContain("\"id\":" + p.getId() + ",");
    }

    @Test
    @DisplayName("Rolled-back operation (409 for insufficient stock) does not evict user's cache")
    void testRolledBackOperationDoesNotEvict() throws Exception {
        Product p = createProduct("RollbackProd_" + System.currentTimeMillis(), catX, 1);

        // User views product and adds 1 to cart
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        mockMvc.perform(post("/api/cart/items")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(p.getId(), 1))))
                .andExpect(status().isOk());

        // Prime cache
        mockMvc.perform(get("/api/recommendations/home").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        // Change stock to 0 behind the scenes so placeOrder fails with 409 Conflict
        p.setStock(0);
        productRepository.save(p);

        // Attempt place order -> fails with 409 Conflict (transaction rolls back!)
        PlaceOrderRequest orderReq = new PlaceOrderRequest("COD", "Test User", "+919876543210", "123 Street");
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isConflict());

        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        try {
            // Next call to /home must still be cached (0 SQL statements)
            mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk());
            assertThat(statistics.getPrepareStatementCount()).isEqualTo(0L);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
