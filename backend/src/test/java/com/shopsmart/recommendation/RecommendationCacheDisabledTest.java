package com.shopsmart.recommendation;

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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "shopsmart.recommendation.cache-enabled=false"
})
class RecommendationCacheDisabledTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User testUser;
    private String token;
    private final List<Long> createdUserIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        testUser = userRepository.save(User.builder()
                .name("NoCache User")
                .email("nocache.user." + System.currentTimeMillis() + "@example.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.CUSTOMER)
                .createdAt(Instant.now())
                .build());
        createdUserIds.add(testUser.getId());
        token = jwtService.generateToken(testUser.getId(), testUser.getEmail(), testUser.getRole());
    }

    @AfterEach
    void tearDown() {
        for (Long uId : createdUserIds) {
            userRepository.deleteById(uId);
        }
        createdUserIds.clear();
    }

    @Test
    @DisplayName("With cache-enabled=false, every call runs queries")
    void testCacheDisabledRunsQueriesEveryCall() throws Exception {
        SessionFactory sessionFactory = entityManager.getEntityManagerFactory().unwrap(SessionFactory.class);
        Statistics statistics = sessionFactory.getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        try {
            // First call runs queries
            mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk());
            long count1 = statistics.getPrepareStatementCount();
            assertThat(count1).isGreaterThan(0L);

            statistics.clear();

            // Second call ALSO runs queries (> 0 statements, not cached)
            mockMvc.perform(get("/api/recommendations/home")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk());
            long count2 = statistics.getPrepareStatementCount();
            assertThat(count2).isGreaterThan(0L);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
