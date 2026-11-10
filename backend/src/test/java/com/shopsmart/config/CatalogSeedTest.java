package com.shopsmart.config;

import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class CatalogSeedTest {

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private CatalogSeeder catalogSeeder;

    private static final Map<String, BigDecimal[]> PRICE_RANGES = Map.of(
            "electronics", new BigDecimal[]{new BigDecimal("499"), new BigDecimal("89999")},
            "mobiles", new BigDecimal[]{new BigDecimal("6999"), new BigDecimal("129999")},
            "fashion", new BigDecimal[]{new BigDecimal("299"), new BigDecimal("5999")},
            "footwear", new BigDecimal[]{new BigDecimal("499"), new BigDecimal("12999")},
            "home-kitchen", new BigDecimal[]{new BigDecimal("199"), new BigDecimal("24999")},
            "books", new BigDecimal[]{new BigDecimal("149"), new BigDecimal("999")},
            "beauty", new BigDecimal[]{new BigDecimal("99"), new BigDecimal("2999")},
            "sports", new BigDecimal[]{new BigDecimal("199"), new BigDecimal("14999")}
    );

    @Test
    @Transactional
    @DisplayName("Catalog seeding meets all requirements and invariants")
    void catalogSeeding_meetsAllInvariants() {
        List<Product> products = productRepository.findAll();

        // 1. 120 products in total
        assertThat(products).hasSize(120);

        // 2. 15 per category
        List<Category> categories = categoryRepository.findAll();
        assertThat(categories).hasSizeGreaterThanOrEqualTo(8);
        for (Category cat : categories) {
            long count = productRepository.countByCategoryId(cat.getId());
            assertThat(count)
                    .as("Category " + cat.getName() + " should have 15 products")
                    .isEqualTo(15);
        }

        // 3. All names unique
        Set<String> uniqueNames = products.stream().map(Product::getName).collect(Collectors.toSet());
        assertThat(uniqueNames).hasSize(120);

        // 4. Every price inside its category range
        for (Product p : products) {
            String slug = p.getCategory().getSlug();
            BigDecimal[] range = PRICE_RANGES.get(slug);
            assertThat(range)
                    .as("Known range for category " + slug)
                    .isNotNull();
            assertThat(p.getPrice())
                    .as("Price for " + p.getName() + " in range [" + range[0] + ", " + range[1] + "]")
                    .isGreaterThanOrEqualTo(range[0])
                    .isLessThanOrEqualTo(range[1]);
        }

        // 5. Exactly 3 products with stock 0 and 5 with stock 1-5
        long stockZeroCount = products.stream().filter(p -> p.getStock() == 0).count();
        assertThat(stockZeroCount).isEqualTo(3);

        long stockLowCount = products.stream().filter(p -> p.getStock() >= 1 && p.getStock() <= 5).count();
        assertThat(stockLowCount).isEqualTo(5);

        // 6. Exactly 6 unrated products (avg_rating 0 and rating_count 0)
        long unratedCount = products.stream()
                .filter(p -> p.getRatingCount() == 0 && p.getAvgRating().compareTo(BigDecimal.ZERO) == 0)
                .count();
        assertThat(unratedCount).isEqualTo(6);

        // 7. Exactly 12 created in the last 7 days
        Instant sevenDaysAgo = Instant.now().minus(Duration.ofDays(7));
        long recentCount = products.stream()
                .filter(p -> p.getCreatedAt().isAfter(sevenDaysAgo))
                .count();
        assertThat(recentCount).isEqualTo(12);

        // 8. purchase_count never above view_count
        for (Product p : products) {
            assertThat(p.getPurchaseCount())
                    .as("Purchase count should not exceed view count for " + p.getName())
                    .isLessThanOrEqualTo(p.getViewCount());
        }

        // 9. All image URLs start with https://picsum.photos/seed/
        for (Product p : products) {
            assertThat(p.getImageUrl())
                    .as("Image URL for " + p.getName())
                    .isNotNull()
                    .startsWith("https://picsum.photos/seed/");
        }

        // 10. Running the seeder a second time does not change the count
        catalogSeeder.run();
        assertThat(productRepository.count()).isEqualTo(120);
    }
}
