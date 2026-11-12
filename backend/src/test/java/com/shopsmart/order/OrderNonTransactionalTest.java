package com.shopsmart.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.cart.CartItem;
import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.event.EventType;
import com.shopsmart.event.UserEvent;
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
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Non-transactional integration test for OrderService and OrderController.
 *
 * This test class does NOT have @Transactional at the class level because:
 * 1. Rule 22 in AGENT_RULES.md requires that service methods returning DTOs build the DTO
 *    inside their own @Transactional boundary (with spring.jpa.open-in-view=false), and that
 *    every new endpoint has at least one integration test running without a surrounding test
 *    transaction to verify that lazy relationships (order items, product details) do not trigger
 *    LazyInitializationException during JSON serialization.
 * 2. Real rollback / atomicity semantics cannot be verified inside a test-managed transaction,
 *    as the outer test transaction masks the real transaction commit/rollback boundary.
 * 3. Multi-threaded concurrency testing requires genuine, concurrent database transactions
 *    to test pessimistic locking (SELECT ... FOR UPDATE) and stock updates across threads.
 *
 * All state created during these tests is cleanly reverted in @AfterEach.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OrderNonTransactionalTest {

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
    private User adminUser;
    private String demoToken;
    private String adminToken;
    private Category category;

    private final List<Long> createdProductIds = new CopyOnWriteArrayList<>();

    @BeforeEach
    void setUp() {
        cleanUp();
        demoUser = userRepository.findByEmail("demo@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("demo@shopsmart.com not found"));
        adminUser = userRepository.findByEmail("admin@shopsmart.com")
                .orElseThrow(() -> new IllegalStateException("admin@shopsmart.com not found"));

        demoToken = jwtService.generateToken(demoUser.getId(), demoUser.getEmail(), demoUser.getRole());
        adminToken = jwtService.generateToken(adminUser.getId(), adminUser.getEmail(), adminUser.getRole());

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

    private Product createProduct(String name, BigDecimal price, int stock, int purchaseCount, boolean active) {
        Product product = productRepository.save(Product.builder()
                .name(name)
                .description("NonTx Description for " + name)
                .price(price.setScale(2, RoundingMode.HALF_UP))
                .stock(stock)
                .purchaseCount(purchaseCount)
                .viewCount(0)
                .avgRating(new BigDecimal("4.00"))
                .ratingCount(5)
                .brand("NonTxBrand")
                .imageUrl("https://picsum.photos/seed/" + name.replace(" ", "") + "/600/600")
                .active(active)
                .category(category)
                .build());
        createdProductIds.add(product.getId());
        return product;
    }

    private PlaceOrderRequest validOrderRequest(String paymentMethod) {
        return new PlaceOrderRequest(
                paymentMethod,
                "Demo NonTx Customer",
                "+1 555-987-6543",
                "456 Oak Avenue, Suite 100, Springfield"
        );
    }

    @Test
    @DisplayName("Atomicity: when second product has insufficient stock, entire transaction rolls back (409)")
    void placeOrder_whenOneItemFailsStockCheck_rollsBackEntirely() throws Exception {
        Product p1 = createProduct("Atomicity Product First", new BigDecimal("100.00"), 10, 0, true);
        Product p2 = createProduct("Atomicity Product Second", new BigDecimal("200.00"), 2, 0, true);

        // Ensure p1 is processed first due to ascending productId ordering
        assertThat(p1.getId()).isLessThan(p2.getId());

        // Demo user cart has qty 2 of p1 (available: 10), and qty 5 of p2 (available: 2 -> insufficient!)
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p1)
                .quantity(2)
                .build());

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p2)
                .quantity(5)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Insufficient stock for 'Atomicity Product Second' (available 2)"));

        // Verify that p1's stock and purchaseCount were NOT changed
        Product reloadedP1 = productRepository.findById(p1.getId()).orElseThrow();
        assertThat(reloadedP1.getStock()).isEqualTo(10);
        assertThat(reloadedP1.getPurchaseCount()).isEqualTo(0);

        // Verify that p2's stock and purchaseCount were NOT changed
        Product reloadedP2 = productRepository.findById(p2.getId()).orElseThrow();
        assertThat(reloadedP2.getStock()).isEqualTo(2);
        assertThat(reloadedP2.getPurchaseCount()).isEqualTo(0);

        // Verify that cart items are NOT cleared
        List<CartItem> remainingCart = cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(demoUser.getId());
        assertThat(remainingCart).hasSize(2);

        // Verify no order rows were created
        assertThat(orderRepository.count()).isEqualTo(0);

        // Verify no user events were created
        assertThat(userEventRepository.count()).isEqualTo(0);
    }

    @Test
    @DisplayName("Concurrency: 2 concurrent users order product with stock 1; exactly one gets 201, one gets 409, final stock is 0")
    void placeOrder_concurrentOrders_onlyOneSucceedsWhenStockIsOne() throws Exception {
        Product p = createProduct("High Demand Item", new BigDecimal("99.99"), 1, 0, true);

        // Both demoUser and adminUser have 1 unit in cart
        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p)
                .quantity(1)
                .build());

        cartItemRepository.save(CartItem.builder()
                .userId(adminUser.getId())
                .product(p)
                .quantity(1)
                .build());

        CyclicBarrier barrier = new CyclicBarrier(2);
        ExecutorService executor = Executors.newFixedThreadPool(2);

        Callable<Integer> placeOrderDemo = () -> {
            barrier.await();
            MvcResult res = mockMvc.perform(post("/api/orders")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(validOrderRequest("COD"))))
                    .andReturn();
            return res.getResponse().getStatus();
        };

        Callable<Integer> placeOrderAdmin = () -> {
            barrier.await();
            MvcResult res = mockMvc.perform(post("/api/orders")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(validOrderRequest("DUMMY_CARD"))))
                    .andReturn();
            return res.getResponse().getStatus();
        };

        Future<Integer> f1 = executor.submit(placeOrderDemo);
        Future<Integer> f2 = executor.submit(placeOrderAdmin);

        int status1 = f1.get(15, TimeUnit.SECONDS);
        int status2 = f2.get(15, TimeUnit.SECONDS);
        executor.shutdown();

        // Exactly one should succeed (201) and one should fail due to lack of stock (409)
        assertThat(List.of(status1, status2)).containsExactlyInAnyOrder(201, 409);

        // Final stock must be 0 and purchaseCount must be 1
        Product reloaded = productRepository.findById(p.getId()).orElseThrow();
        assertThat(reloaded.getStock()).isEqualTo(0);
        assertThat(reloaded.getPurchaseCount()).isEqualTo(1);

        // Exactly 1 order created in DB
        assertThat(orderRepository.count()).isEqualTo(1);

        // Exactly 1 PURCHASE event created in DB
        List<UserEvent> events = userEventRepository.findAll();
        assertThat(events).hasSize(1);
        assertThat(events.getFirst().getEventType()).isEqualTo(EventType.PURCHASE);
        assertThat(events.getFirst().getProduct().getId()).isEqualTo(p.getId());
    }

    @Test
    @DisplayName("Full happy path without surrounding transaction: place order and get order")
    void placeOrder_andGetOrder_happyPathWithoutSurroundingTransaction() throws Exception {
        Product p1 = createProduct("NonTx Happy P1", new BigDecimal("150.00"), 10, 0, true);
        Product p2 = createProduct("NonTx Happy P2", new BigDecimal("50.00"), 10, 0, true);

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p1)
                .quantity(2)
                .build());

        cartItemRepository.save(CartItem.builder()
                .userId(demoUser.getId())
                .product(p2)
                .quantity(1)
                .build());

        PlaceOrderRequest request = validOrderRequest("COD");

        // 1. POST /api/orders
        String postResponse = mockMvc.perform(post("/api/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.totalAmount").value(350.00))
                .andExpect(jsonPath("$.itemCount").value(3))
                .andExpect(jsonPath("$.paymentMethod").value("COD"))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andReturn().getResponse().getContentAsString();

        OrderDetail created = objectMapper.readValue(postResponse, OrderDetail.class);

        // 2. GET /api/orders/{id}
        mockMvc.perform(get("/api/orders/" + created.id())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + demoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(created.id()))
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.totalAmount").value(350.00))
                .andExpect(jsonPath("$.itemCount").value(3))
                .andExpect(jsonPath("$.items", hasSize(2)));

        // Verify cart cleared
        assertThat(cartItemRepository.findByUserIdOrderByAddedAtAscIdAsc(demoUser.getId())).isEmpty();

        // Verify stock updated
        assertThat(productRepository.findById(p1.getId()).orElseThrow().getStock()).isEqualTo(8);
        assertThat(productRepository.findById(p2.getId()).orElseThrow().getStock()).isEqualTo(9);

        // Verify purchase events created
        assertThat(userEventRepository.findByUserIdAndEventType(demoUser.getId(), EventType.PURCHASE)).hasSize(2);
    }
}
