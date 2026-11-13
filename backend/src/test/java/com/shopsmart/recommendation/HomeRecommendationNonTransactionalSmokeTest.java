package com.shopsmart.recommendation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.event.TrackEventRequest;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class HomeRecommendationNonTransactionalSmokeTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private UserEventRepository userEventRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Long tempUserId;
    private Long targetProductId;
    private Long originalViewCount;

    @AfterEach
    void tearDown() {
        if (tempUserId != null) {
            userEventRepository.deleteAll(userEventRepository.findByUserId(tempUserId));
            userRepository.deleteById(tempUserId);
            tempUserId = null;
        }
        if (targetProductId != null && originalViewCount != null) {
            productRepository.findById(targetProductId).ifPresent(p -> {
                p.setViewCount(originalViewCount);
                productRepository.save(p);
            });
            targetProductId = null;
            originalViewCount = null;
        }
    }

    @Test
    @DisplayName("Non-transactional smoke test: temporary user sends VIEW event, /home becomes personalized for viewed category, then cleans up")
    void testPersonalizedHomeSmoke() throws Exception {
        // 1. Pick a seed product
        Product product = productRepository.findAll().stream()
                .filter(Product::isActive)
                .filter(p -> p.getStock() > 0)
                .findFirst()
                .orElseThrow();
        targetProductId = product.getId();
        originalViewCount = product.getViewCount();
        Long targetCategoryId = product.getCategory().getId();

        // 2. Create temporary committed user
        User tempUser = userRepository.save(User.builder()
                .name("Smoke User")
                .email("smoke.user." + System.currentTimeMillis() + "@example.com")
                .passwordHash(passwordEncoder.encode("Smoke@123"))
                .role(Role.CUSTOMER)
                .createdAt(Instant.now())
                .build());
        tempUserId = tempUser.getId();

        String tempToken = jwtService.generateToken(tempUser.getId(), tempUser.getEmail(), tempUser.getRole());

        // 3. Send VIEW event via POST /api/events
        TrackEventRequest eventRequest = new TrackEventRequest(targetProductId, "VIEW");
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + tempToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(eventRequest)))
                .andExpect(status().isAccepted());

        // 4. Call GET /api/recommendations/home with token
        String res = mockMvc.perform(get("/api/recommendations/home")
                        .header("Authorization", "Bearer " + tempToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        HomeRecommendations home = objectMapper.readValue(res, HomeRecommendations.class);
        assertThat(home.personalized()).isTrue();
        assertThat(home.sections()).isNotEmpty();

        RecommendationSection recSection = home.sections().get(0);
        assertThat(recSection.key()).isEqualTo("RECOMMENDED_FOR_YOU");
        assertThat(recSection.items()).isNotEmpty();
        assertThat(recSection.items().get(0).categoryId()).isEqualTo(targetCategoryId);
    }
}
