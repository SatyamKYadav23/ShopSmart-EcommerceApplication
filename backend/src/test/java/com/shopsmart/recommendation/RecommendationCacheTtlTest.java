package com.shopsmart.recommendation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.event.TrackEventRequest;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "shopsmart.recommendation.cache-enabled=true",
        "shopsmart.recommendation.cache-ttl-seconds=1"
})
class RecommendationCacheTtlTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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
    private JwtService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User testUser;
    private String token;
    private final List<Long> createdProductIds = new ArrayList<>();
    private final List<Long> createdUserIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        if (cacheManager.getCache(CacheConfig.HOME_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.HOME_RECS_CACHE).clear();
        }
        if (cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE).clear();
        }

        testUser = userRepository.save(User.builder()
                .name("TTL Test User")
                .email("ttl.user." + System.currentTimeMillis() + "@example.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.CUSTOMER)
                .createdAt(Instant.now())
                .build());
        createdUserIds.add(testUser.getId());
        token = jwtService.generateToken(testUser.getId(), testUser.getEmail(), testUser.getRole());
    }

    @AfterEach
    void tearDown() {
        if (cacheManager.getCache(CacheConfig.HOME_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.HOME_RECS_CACHE).clear();
        }
        if (cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE).clear();
        }

        for (Long uId : createdUserIds) {
            userEventRepository.deleteAll(userEventRepository.findByUserId(uId));
            userRepository.deleteById(uId);
        }
        createdUserIds.clear();

        for (Long pId : createdProductIds) {
            productRepository.deleteById(pId);
        }
        createdProductIds.clear();
    }

    @Test
    @DisplayName("TTL: with cache-ttl-seconds=1, recomputed result after ~1.5s reflects DB change")
    void testCacheTtlExpiration() throws Exception {
        Category category = categoryRepository.findAll().get(0);

        Product product = productRepository.save(Product.builder()
                .name("TtlOriginalName")
                .description("Test description")
                .brand("BrandTest")
                .price(new BigDecimal("120.00").setScale(2, RoundingMode.HALF_UP))
                .stock(20)
                .category(category)
                .active(true)
                .purchaseCount(15L)
                .viewCount(60L)
                .avgRating(new BigDecimal("4.80").setScale(2, RoundingMode.HALF_UP))
                .ratingCount(25)
                .createdAt(Instant.now())
                .imageUrl("https://picsum.photos/seed/ttl/600/600")
                .build());
        createdProductIds.add(product.getId());

        // View product so it's in recommendations
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(product.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        // First call caches recommendations containing "TtlOriginalName"
        MvcResult res1 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home1 = objectMapper.readValue(res1.getResponse().getContentAsString(), HomeRecommendations.class);
        boolean containsOriginal = home1.sections().stream()
                .flatMap(s -> s.items().stream())
                .anyMatch(i -> "TtlOriginalName".equals(i.name()));
        assertThat(containsOriginal).isTrue();

        // Change product name directly in database without using Admin endpoint (evictor is NOT called!)
        product.setName("TtlUpdatedName");
        productRepository.save(product);

        // Immediate call: should still return cached result with "TtlOriginalName"
        MvcResult res2 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home2 = objectMapper.readValue(res2.getResponse().getContentAsString(), HomeRecommendations.class);
        boolean stillContainsOriginal = home2.sections().stream()
                .flatMap(s -> s.items().stream())
                .anyMatch(i -> "TtlOriginalName".equals(i.name()));
        assertThat(stillContainsOriginal).isTrue();

        // Wait 1.5 seconds for cache TTL (1 second) to expire
        Thread.sleep(1500);

        // Call again after TTL expiration: recomputed from DB, now contains "TtlUpdatedName"
        MvcResult res3 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home3 = objectMapper.readValue(res3.getResponse().getContentAsString(), HomeRecommendations.class);
        boolean containsUpdated = home3.sections().stream()
                .flatMap(s -> s.items().stream())
                .anyMatch(i -> "TtlUpdatedName".equals(i.name()));
        assertThat(containsUpdated).isTrue();
    }
}
