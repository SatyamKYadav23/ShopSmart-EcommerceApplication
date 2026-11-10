package com.shopsmart.config;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.category.SlugUtils;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Slf4j
@Component
@Order(2)
@RequiredArgsConstructor
public class CatalogSeeder implements CommandLineRunner {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ObjectMapper objectMapper;
    private final Environment environment;

    @Value("${shopsmart.seed.enabled:false}")
    private boolean seedEnabled;

    private static final Set<Integer> STOCK_ZERO_INDICES = Set.of(0, 30, 60);
    private static final Set<Integer> STOCK_LOW_INDICES = Set.of(15, 45, 75, 90, 105);
    private static final Set<Integer> UNRATED_INDICES = Set.of(7, 22, 37, 52, 67, 82);
    private static final Set<Integer> RECENT_INDICES = Set.of(3, 13, 23, 33, 43, 53, 63, 73, 83, 93, 103, 113);

    public record ProductSeedDto(
            String name,
            String description,
            BigDecimal price,
            String brand,
            String categorySlug
    ) {}

    @Override
    @Transactional
    public void run(String... args) {
        List<String> activeProfiles = Arrays.asList(environment.getActiveProfiles());
        List<String> defaultProfiles = Arrays.asList(environment.getDefaultProfiles());
        boolean isDev = activeProfiles.contains("dev") || (activeProfiles.isEmpty() && defaultProfiles.contains("dev"));

        if (!isDev && !seedEnabled) {
            log.info("CatalogSeeder skipped: active profile is not dev and SHOPSMART_SEED is not enabled.");
            return;
        }

        if (productRepository.count() > 0) {
            log.info("Products table is not empty; skipping catalog seeding.");
            return;
        }

        try {
            ClassPathResource resource = new ClassPathResource("seed/products.json");
            List<ProductSeedDto> seedEntries;
            try (InputStream is = resource.getInputStream()) {
                seedEntries = objectMapper.readValue(is, new TypeReference<>() {});
            }

            Map<String, Category> categoryMap = new HashMap<>();
            for (Category cat : categoryRepository.findAll()) {
                categoryMap.put(cat.getSlug(), cat);
            }

            Random random = new Random(42);
            Instant now = Instant.now();
            List<Product> productsToSave = new ArrayList<>(seedEntries.size());

            for (int i = 0; i < seedEntries.size(); i++) {
                ProductSeedDto entry = seedEntries.get(i);
                Category category = categoryMap.get(entry.categorySlug());
                if (category == null) {
                    throw new IllegalStateException("Category not found for slug: " + entry.categorySlug());
                }

                // 1. stock
                int stock;
                if (STOCK_ZERO_INDICES.contains(i)) {
                    stock = 0;
                } else if (STOCK_LOW_INDICES.contains(i)) {
                    stock = 1 + random.nextInt(5); // 1..5
                } else {
                    stock = 10 + random.nextInt(191); // 10..200
                }

                // 2. view_count & purchase_count
                long viewCount = random.nextInt(501); // 0..500
                long maxPurchase = Math.min(80L, viewCount);
                long purchaseCount = maxPurchase == 0 ? 0 : random.nextInt((int) maxPurchase + 1);

                // 3. avg_rating & rating_count
                BigDecimal avgRating;
                int ratingCount;
                if (UNRATED_INDICES.contains(i)) {
                    avgRating = BigDecimal.ZERO.setScale(2);
                    ratingCount = 0;
                } else {
                    int ratingCents = 300 + random.nextInt(191); // 300..490
                    avgRating = BigDecimal.valueOf(ratingCents, 2);
                    ratingCount = 5 + random.nextInt(296); // 5..300
                }

                // 4. created_at
                Instant createdAt;
                if (RECENT_INDICES.contains(i)) {
                    long minutesAgo = 60 + random.nextInt(6 * 24 * 60); // 1 hour to 6 days
                    createdAt = now.minus(Duration.ofMinutes(minutesAgo));
                } else {
                    long minutesAgo = (8 * 24 * 60) + random.nextInt((90 - 8) * 24 * 60); // 8 to 90 days
                    createdAt = now.minus(Duration.ofMinutes(minutesAgo));
                }

                // 5. image_url
                String slug = SlugUtils.toSlug(entry.name());
                String imageUrl = "https://picsum.photos/seed/" + slug + "/600/600";

                Product product = Product.builder()
                        .name(entry.name())
                        .description(entry.description())
                        .price(entry.price())
                        .brand(entry.brand())
                        .category(category)
                        .stock(stock)
                        .imageUrl(imageUrl)
                        .avgRating(avgRating)
                        .ratingCount(ratingCount)
                        .viewCount(viewCount)
                        .purchaseCount(purchaseCount)
                        .active(true)
                        .createdAt(createdAt)
                        .build();

                productsToSave.add(product);
            }

            productRepository.saveAll(productsToSave);
            log.info("Catalog seeded with {} products.", productsToSave.size());

        } catch (Exception e) {
            log.error("Failed to seed catalog", e);
            throw new RuntimeException("Failed to seed catalog", e);
        }
    }
}
