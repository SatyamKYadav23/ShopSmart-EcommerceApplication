package com.shopsmart.recommendation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.auth.AuthResponse;
import com.shopsmart.auth.RegisterRequest;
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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.CacheManager;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {"shopsmart.recommendation.cache-enabled=true"})
class RecommendationEndToEndDemoTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CacheManager cacheManager;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private UserEventRepository userEventRepository;

    @Autowired
    private CartItemRepository cartItemRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Autowired
    private com.shopsmart.user.UserRepository userRepository;

    private Long registeredUserId;
    private Long createdOrderId;
    private final Map<Long, Long> originalViewCounts = new HashMap<>();

    @BeforeEach
    void setUp() {
        clearAllCaches();
    }

    @AfterEach
    void tearDown() {
        clearAllCaches();

        if (createdOrderId != null) {
            orderItemRepository.deleteAll(orderItemRepository.findByOrderId(createdOrderId));
            orderRepository.deleteById(createdOrderId);
            createdOrderId = null;
        }

        if (registeredUserId != null) {
            cartItemRepository.deleteByUserId(registeredUserId);
            userEventRepository.deleteAll(userEventRepository.findByUserId(registeredUserId));
            userRepository.deleteById(registeredUserId);
            registeredUserId = null;
        }

        // Restore view counts modified during test
        for (Map.Entry<Long, Long> entry : originalViewCounts.entrySet()) {
            productRepository.findById(entry.getKey()).ifPresent(p -> {
                p.setViewCount(entry.getValue());
                productRepository.save(p);
            });
        }
        originalViewCounts.clear();
    }

    private void clearAllCaches() {
        if (cacheManager.getCache(CacheConfig.HOME_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.HOME_RECS_CACHE).clear();
        }
        if (cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE) != null) {
            cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE).clear();
        }
    }

    @Test
    @DisplayName("End-to-End Demo: Fresh user -> Footwear events -> Personalized home -> Cart & Purchase eviction -> Cancel restore")
    void testRecommendationEndToEndDemo() throws Exception {
        // 1. Register brand-new user -> home shows Trending + New Arrivals only (not personalized)
        String userEmail = "demo.shopper." + System.currentTimeMillis() + "@example.com";
        RegisterRequest registerReq = new RegisterRequest("Demo Shopper", userEmail, "DemoPass@123");
        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andReturn();

        AuthResponse auth = objectMapper.readValue(regRes.getResponse().getContentAsString(), AuthResponse.class);
        String token = auth.token();
        registeredUserId = auth.user().id();

        MvcResult homeRes1 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home1 = objectMapper.readValue(homeRes1.getResponse().getContentAsString(), HomeRecommendations.class);

        assertThat(home1.personalized()).isFalse();
        List<String> titles1 = home1.sections().stream().map(RecommendationSection::title).toList();
        assertThat(titles1).containsExactly("Trending Now", "New Arrivals");

        // 2. View 5 different Footwear products and add one to cart
        Category footwearCategory = categoryRepository.findByNameIgnoreCase("Footwear").orElseThrow();
        List<Product> footwearProducts = productRepository.findByCategoryId(footwearCategory.getId()).stream()
                .filter(p -> p.isActive() && p.getStock() > 0)
                .limit(5)
                .toList();
        assertThat(footwearProducts).hasSize(5);

        for (Product p : footwearProducts) {
            originalViewCounts.put(p.getId(), p.getViewCount());
            mockMvc.perform(post("/api/events")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                    .andExpect(status().isAccepted());
        }

        // 1 CART event for the first footwear product
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(footwearProducts.get(0).getId(), "CART"))))
                .andExpect(status().isAccepted());

        // 3. Reload home -> "Recommended for You" appears, starts with 4 Footwear, "Because you viewed Footwear" exists
        MvcResult homeRes2 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home2 = objectMapper.readValue(homeRes2.getResponse().getContentAsString(), HomeRecommendations.class);

        assertThat(home2.personalized()).isTrue();
        assertThat(home2.sections()).isNotEmpty();
        RecommendationSection recSection2 = home2.sections().get(0);
        assertThat(recSection2.title()).isEqualTo("Recommended for You");

        // Starts with 4 Footwear items (max per category in top recommendations)
        List<RecommendedProduct> recItems = recSection2.items();
        assertThat(recItems.size()).isGreaterThanOrEqualTo(4);
        for (int i = 0; i < 4; i++) {
            assertThat(recItems.get(i).categoryId()).isEqualTo(footwearCategory.getId());
        }

        // "Because you viewed Footwear" section exists
        boolean hasBecauseSection = home2.sections().stream()
                .anyMatch(s -> s.title().contains("Because you viewed Footwear"));
        assertThat(hasBecauseSection).isTrue();

        // 4. Add top recommended product to cart -> disappears from Recommended for You
        Long topProductId = recItems.get(0).id();
        mockMvc.perform(post("/api/cart/items")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddCartItemRequest(topProductId, 1))))
                .andExpect(status().isOk());

        MvcResult homeRes3 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home3 = objectMapper.readValue(homeRes3.getResponse().getContentAsString(), HomeRecommendations.class);
        RecommendationSection recSection3 = home3.sections().get(0);
        assertThat(recSection3.title()).isEqualTo("Recommended for You");
        assertThat(recSection3.items().stream().map(RecommendedProduct::id)).doesNotContain(topProductId);

        // Also disappears from "Because you viewed Footwear"
        home3.sections().stream()
                .filter(s -> s.title().contains("Because you viewed Footwear"))
                .findFirst()
                .ifPresent(s -> assertThat(s.items().stream().map(RecommendedProduct::id)).doesNotContain(topProductId));

        // 5. Place order -> product stays out of recommendations
        PlaceOrderRequest orderReq = new PlaceOrderRequest("COD", "Demo Shopper", "+919876543210", "456 Shopping Lane");
        MvcResult orderRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderReq)))
                .andExpect(status().isCreated())
                .andReturn();
        createdOrderId = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult homeRes4 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home4 = objectMapper.readValue(homeRes4.getResponse().getContentAsString(), HomeRecommendations.class);
        RecommendationSection recSection4 = home4.sections().get(0);
        assertThat(recSection4.title()).isEqualTo("Recommended for You");
        assertThat(recSection4.items().stream().map(RecommendedProduct::id)).doesNotContain(topProductId);

        home4.sections().stream()
                .filter(s -> s.title().contains("Because you viewed Footwear"))
                .findFirst()
                .ifPresent(s -> assertThat(s.items().stream().map(RecommendedProduct::id)).doesNotContain(topProductId));

        // 6. Cancel order -> product is no longer excluded and returns to recommendations
        mockMvc.perform(post("/api/orders/" + createdOrderId + "/cancel")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        MvcResult homeRes5 = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        HomeRecommendations home5 = objectMapper.readValue(homeRes5.getResponse().getContentAsString(), HomeRecommendations.class);
        RecommendationSection recSection5 = home5.sections().get(0);
        assertThat(recSection5.title()).isEqualTo("Recommended for You");
        assertThat(recSection5.items().stream().map(RecommendedProduct::id)).contains(topProductId);
    }
}
