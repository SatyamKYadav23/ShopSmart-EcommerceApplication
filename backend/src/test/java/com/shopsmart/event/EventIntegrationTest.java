package com.shopsmart.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.emptyString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class EventIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserEventRepository userEventRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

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
        userEventRepository.deleteAll();
    }

    private Product createProduct(String name, boolean active, long viewCount) {
        return productRepository.save(Product.builder()
                .name(name)
                .description("Event Test Description for " + name)
                .price(new BigDecimal("100.00"))
                .stock(50)
                .purchaseCount(0)
                .viewCount(viewCount)
                .avgRating(new BigDecimal("4.00"))
                .ratingCount(5)
                .brand("EventBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
    }

    @Test
    @DisplayName("VIEW creates one event and raises view_count by exactly 1 with 202 empty body")
    void track_view_createsEventAndIncrementsViewCount() throws Exception {
        Product p = createProduct("View Item Alpha", true, 10);

        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted())
                .andExpect(content().string(emptyString()));

        // Check event created
        List<UserEvent> events = userEventRepository.findByUserId(demoUser.getId());
        assertThat(events).hasSize(1);
        assertThat(events.getFirst().getEventType()).isEqualTo(EventType.VIEW);
        assertThat(events.getFirst().getProduct().getId()).isEqualTo(p.getId());

        // Check view_count incremented
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(11);
    }

    @Test
    @DisplayName("A second VIEW right after leaves one event and the same count (dedupe)")
    void track_secondViewRightAfter_isDeduped() throws Exception {
        Product p = createProduct("View Item Dedupe", true, 5);

        // First VIEW
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted())
                .andExpect(content().string(emptyString()));

        // Second VIEW right after
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted())
                .andExpect(content().string(emptyString()));

        // Exactly 1 event exists
        List<UserEvent> events = userEventRepository.findByUserId(demoUser.getId());
        assertThat(events).hasSize(1);

        // View count only incremented once: 5 + 1 = 6
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(6);
    }

    @Test
    @DisplayName("A VIEW when existing event is 31 minutes old creates a new event and raises the count")
    void track_viewAfterThirtyMinutes_createsNewEventAndIncrementsCount() throws Exception {
        Product p = createProduct("View Item Expired Dedupe", true, 20);

        // Insert older VIEW event (31 minutes ago)
        userEventRepository.save(UserEvent.builder()
                .userId(demoUser.getId())
                .product(p)
                .eventType(EventType.VIEW)
                .createdAt(Instant.now().minus(31, ChronoUnit.MINUTES))
                .build());

        // New VIEW request
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted())
                .andExpect(content().string(emptyString()));

        // Now 2 events exist
        List<UserEvent> events = userEventRepository.findByUserId(demoUser.getId());
        assertThat(events).hasSize(2);

        // View count incremented: 20 + 1 = 21
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(21);
    }

    @Test
    @DisplayName("Two different users viewing the same product each count")
    void track_twoDifferentUsersViewingSameProduct_eachCount() throws Exception {
        Product p = createProduct("Shared Product", true, 0);

        // Demo user views
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        // Admin user views
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isAccepted());

        assertThat(userEventRepository.findByUserId(demoUser.getId())).hasSize(1);
        assertThat(userEventRepository.findByUserId(adminUser.getId())).hasSize(1);

        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(2);
    }

    @Test
    @DisplayName("WISHLIST and CART create events and leave view_count unchanged")
    void track_wishlistAndCart_createEventsWithoutModifyingViewCount() throws Exception {
        Product p = createProduct("Non View Item", true, 15);

        // WISHLIST
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "WISHLIST"))))
                .andExpect(status().isAccepted())
                .andExpect(content().string(emptyString()));

        // CART
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "CART"))))
                .andExpect(status().isAccepted())
                .andExpect(content().string(emptyString()));

        // 2 events recorded
        List<UserEvent> events = userEventRepository.findByUserId(demoUser.getId());
        assertThat(events).hasSize(2);
        assertThat(events).extracting(UserEvent::getEventType)
                .containsExactlyInAnyOrder(EventType.WISHLIST, EventType.CART);

        // View count untouched
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(15);
    }

    @Test
    @DisplayName("PURCHASE, unknown type, and missing type return 400 with fieldErrors")
    void track_invalidTypes_return400WithFieldErrors() throws Exception {
        Product p = createProduct("Valid Item", true, 0);

        // PURCHASE rejected
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("productId", p.getId(), "type", "PURCHASE"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("type")));

        // Unknown type
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("productId", p.getId(), "type", "UNKNOWN"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("type")));

        // Missing type
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("productId", p.getId()))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("type")));
    }

    @Test
    @DisplayName("Missing productId returns 400 with fieldErrors")
    void track_missingProductId_returns400WithFieldErrors() throws Exception {
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("type", "VIEW"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors[*].field").value(hasItem("productId")));
    }

    @Test
    @DisplayName("Unknown product returns 404")
    void track_unknownProduct_returns404() throws Exception {
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(9999999L, "VIEW"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("Inactive product returns 404")
    void track_inactiveProduct_returns404() throws Exception {
        Product inactive = createProduct("Inactive Product", false, 0);

        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(inactive.getId(), "VIEW"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("Anonymous and garbage-token requests return 401")
    void track_unauthenticated_returns401() throws Exception {
        Product p = createProduct("Auth Test Item", true, 0);

        // Anonymous
        mockMvc.perform(post("/api/events")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isUnauthorized());

        // Garbage token
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer definitely.not.a.valid.jwt.token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TrackEventRequest(p.getId(), "VIEW"))))
                .andExpect(status().isUnauthorized());
    }
}
