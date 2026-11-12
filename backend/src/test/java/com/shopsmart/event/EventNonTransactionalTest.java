package com.shopsmart.event;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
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
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Non-transactional integration test for EventService and EventController.
 *
 * This test class intentionally does NOT declare @Transactional at the class level because:
 * 1. Rule 22 in AGENT_RULES.md requires non-transactional testing of endpoint behaviour
 *    to verify genuine database commit semantics and ensure deduplication queries find rows
 *    across distinct transactions without an artificial outer rollback boundary.
 * 2. Multi-threaded concurrency testing requires real concurrent database transactions
 *    to verify that atomic updates (UPDATE Product p SET p.viewCount = p.viewCount + 1)
 *    prevent lost updates across independent database connections without interference
 *    from a shared test transaction.
 *
 * All state created during each test is reliably cleaned up in @AfterEach.
 */
@SpringBootTest
@AutoConfigureMockMvc
class EventNonTransactionalTest {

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
    private String demoToken;
    private Category category;

    private final List<Long> createdProductIds = new CopyOnWriteArrayList<>();
    private final List<Long> createdUserIds = new CopyOnWriteArrayList<>();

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
        userEventRepository.deleteAll();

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

    private Product createProduct(String name, boolean active, long initialViewCount) {
        Product p = productRepository.save(Product.builder()
                .name(name)
                .description("Non-Tx Event Test Description for " + name)
                .price(new BigDecimal("99.99"))
                .stock(50)
                .purchaseCount(0)
                .viewCount(initialViewCount)
                .avgRating(new BigDecimal("4.50"))
                .ratingCount(10)
                .brand("EventNonTxBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
        createdProductIds.add(p.getId());
        return p;
    }

    @Test
    @DisplayName("Repeated VIEW leaves exactly one committed event and view_count incremented by 1")
    void repeatedView_commitsExactlyOneEvent_andIncrementsViewCountOnce() throws Exception {
        Product product = createProduct("NonTx Repeated View Product", true, 0L);

        Map<String, Object> body = Map.of(
                "productId", product.getId(),
                "type", "VIEW"
        );

        // First call: should record event and increment view_count
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isAccepted());

        // Second call immediately after: within 30 min dedupe window -> no new event, no view_count increment
        mockMvc.perform(post("/api/events")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isAccepted());

        // Assert database state
        Product reloaded = productRepository.findById(product.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(1L);

        List<UserEvent> events = userEventRepository.findAll();
        assertThat(events).hasSize(1);
        UserEvent event = events.getFirst();
        assertThat(event.getUserId()).isEqualTo(demoUser.getId());
        assertThat(event.getProduct().getId()).isEqualTo(product.getId());
        assertThat(event.getEventType()).isEqualTo(EventType.VIEW);
    }

    @Test
    @DisplayName("Lost-update concurrency test: 5 temporary users sending concurrent VIEW requests from 5 threads")
    void concurrentViews_fromFiveThreads_noLostUpdates() throws Exception {
        Product product = createProduct("NonTx Concurrent View Product", true, 0L);

        int threadCount = 5;
        List<User> tempUsers = new ArrayList<>();
        List<String> tempTokens = new ArrayList<>();

        for (int i = 1; i <= threadCount; i++) {
            User tempUser = userRepository.save(User.builder()
                    .name("Temp User " + i)
                    .email("tempuser" + i + "_" + System.currentTimeMillis() + "@test.com")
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

        Map<String, Object> body = Map.of(
                "productId", product.getId(),
                "type", "VIEW"
        );
        String requestJson = objectMapper.writeValueAsString(body);

        for (String token : tempTokens) {
            tasks.add(() -> {
                barrier.await();
                return mockMvc.perform(post("/api/events")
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
            assertThat(future.get()).isEqualTo(202);
        }

        // Verify product viewCount is exactly 5 (atomic in-database increment, no lost updates)
        Product reloaded = productRepository.findById(product.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(5L);

        // Verify exactly 5 committed user_events exist
        List<UserEvent> events = userEventRepository.findAll();
        assertThat(events).hasSize(threadCount);
        for (UserEvent ev : events) {
            assertThat(ev.getProduct().getId()).isEqualTo(product.getId());
            assertThat(ev.getEventType()).isEqualTo(EventType.VIEW);
        }
        List<Long> eventUserIds = events.stream().map(UserEvent::getUserId).toList();
        List<Long> expectedUserIds = tempUsers.stream().map(User::getId).toList();
        assertThat(eventUserIds).containsExactlyInAnyOrderElementsOf(expectedUserIds);
    }
}
