package com.shopsmart.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.security.JwtService;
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
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Non-transactional integration tests for order cancellation.
 *
 * This test class intentionally does NOT have @Transactional at the class level because:
 * 1. Rule 22 in AGENT_RULES.md: We must verify that service methods build DTOs safely inside their
 *    own transaction and that responses serialize without LazyInitializationException when open-in-view is disabled.
 * 2. True database commit verification: To prove that stock increment and purchase_count decrement are
 *    actually committed to PostgreSQL, the test must execute outside a rolling-back test transaction.
 * 3. Multi-threaded concurrency testing: To verify that simultaneous cancellation requests acquire real
 *    database row locks (PESSIMISTIC_WRITE) and refresh state so stock is restored exactly once, concurrent
 *    threads must run with real, independent database transactions.
 *
 * All test data created during test execution is strictly cleaned up in @AfterEach.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OrderCancelNonTransactionalTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Autowired
    private CartItemRepository cartItemRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserEventRepository userEventRepository;

    @Autowired
    private JwtService jwtService;

    private User demoUser;
    private String demoToken;
    private Category category;

    private final List<Long> createdProductIds = new CopyOnWriteArrayList<>();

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
        orderItemRepository.deleteAll();
        orderRepository.deleteAll();
        cartItemRepository.deleteAll();
        for (Long id : createdProductIds) {
            try {
                productRepository.deleteById(id);
            } catch (Exception ignored) {
            }
        }
        createdProductIds.clear();
    }

    private Product createProduct(String name, BigDecimal price, int stock, int purchaseCount) {
        Product product = productRepository.save(Product.builder()
                .name(name)
                .description("Cancel NonTx Description for " + name)
                .price(price.setScale(2, RoundingMode.HALF_UP))
                .stock(stock)
                .purchaseCount(purchaseCount)
                .viewCount(0)
                .avgRating(new BigDecimal("4.00"))
                .ratingCount(5)
                .brand("CancelNonTxBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(true)
                .category(category)
                .build());
        createdProductIds.add(product.getId());
        return product;
    }

    private Order placeOrder(User user, String token, Product product, int quantity) throws Exception {
        cartItemRepository.deleteByUserId(user.getId());
        cartItemRepository.save(CartItem.builder()
                .userId(user.getId())
                .product(product)
                .quantity(quantity)
                .build());

        PlaceOrderRequest request = new PlaceOrderRequest(
                "COD",
                user.getName(),
                "+1 555-987-6543",
                "789 Concurrency Road, Suite 300, Springfield"
        );

        String res = mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        OrderDetail detail = objectMapper.readValue(res, OrderDetail.class);
        return orderRepository.findById(detail.id()).orElseThrow();
    }

    @Test
    @DisplayName("Place order then cancel: verifies committed stock and purchase_count are back to original values")
    void placeOrder_andCancelOrder_verifiesCommittedStockAndPurchaseCountRestored() throws Exception {
        Product p = createProduct("Committed Stock Item", new BigDecimal("120.00"), 10, 0);

        // Place order for qty 4
        Order order = placeOrder(demoUser, demoToken, p, 4);

        // Verify committed intermediate stock and purchaseCount
        Product afterOrder = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterOrder.getStock()).isEqualTo(6);
        assertThat(afterOrder.getPurchaseCount()).isEqualTo(4);

        // Cancel order via API
        mockMvc.perform(post("/api/orders/" + order.getId() + "/cancel")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(order.getId()))
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        // Verify committed final stock and purchaseCount are completely restored
        Product afterCancel = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterCancel.getStock()).isEqualTo(10);
        assertThat(afterCancel.getPurchaseCount()).isEqualTo(0);

        // Verify committed order status is CANCELLED
        Order reloadedOrder = orderRepository.findById(order.getId()).orElseThrow();
        assertThat(reloadedOrder.getStatus()).isEqualTo(OrderStatus.CANCELLED);
    }

    @Test
    @DisplayName("Concurrency: two simultaneous cancels of same order give exactly one 200 and one 409, restoring stock once")
    void cancelOrder_concurrentCancels_onlyOneSucceedsAndStockRestoredOnce() throws Exception {
        Product p = createProduct("Concurrent Cancel Item", new BigDecimal("150.00"), 20, 0);

        // Place order for qty 5
        Order order = placeOrder(demoUser, demoToken, p, 5);

        Product afterOrder = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterOrder.getStock()).isEqualTo(15);
        assertThat(afterOrder.getPurchaseCount()).isEqualTo(5);

        CyclicBarrier barrier = new CyclicBarrier(2);
        ExecutorService executor = Executors.newFixedThreadPool(2);

        Callable<Integer> cancelTask = () -> {
            barrier.await();
            MvcResult res = mockMvc.perform(post("/api/orders/" + order.getId() + "/cancel")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                    .andReturn();
            return res.getResponse().getStatus();
        };

        Future<Integer> f1 = executor.submit(cancelTask);
        Future<Integer> f2 = executor.submit(cancelTask);

        int s1 = f1.get(15, TimeUnit.SECONDS);
        int s2 = f2.get(15, TimeUnit.SECONDS);
        executor.shutdown();

        // Exactly one gets 200 and one gets 409
        assertThat(List.of(s1, s2)).containsExactlyInAnyOrder(200, 409);

        // Stock restored exactly once: 15 + 5 = 20 (NOT 25)
        Product afterCancel = productRepository.findById(p.getId()).orElseThrow();
        assertThat(afterCancel.getStock()).isEqualTo(20);
        assertThat(afterCancel.getPurchaseCount()).isEqualTo(0);

        // Order is CANCELLED
        Order reloadedOrder = orderRepository.findById(order.getId()).orElseThrow();
        assertThat(reloadedOrder.getStatus()).isEqualTo(OrderStatus.CANCELLED);
    }
}
