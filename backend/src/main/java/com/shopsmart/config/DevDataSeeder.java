package com.shopsmart.config;

import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.category.SlugUtils;
import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

@Slf4j
@Component
@Order(1)
@RequiredArgsConstructor
public class DevDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    @Value("${shopsmart.seed.enabled:false}")
    private boolean seedEnabled;

    private static final List<String> SEED_CATEGORIES = List.of(
            "Electronics",
            "Mobiles",
            "Fashion",
            "Footwear",
            "Home & Kitchen",
            "Books",
            "Beauty",
            "Sports"
    );

    @Override
    public void run(String... args) {
        List<String> activeProfiles = Arrays.asList(environment.getActiveProfiles());
        List<String> defaultProfiles = Arrays.asList(environment.getDefaultProfiles());

        boolean isDev = activeProfiles.contains("dev") || (activeProfiles.isEmpty() && defaultProfiles.contains("dev"));

        if (!isDev && !seedEnabled) {
            log.info("DevDataSeeder skipped: active profile is not dev and seed is not explicitly enabled.");
            return;
        }

        boolean seededAnyUsers = false;

        if (!userRepository.existsByEmail("admin@shopsmart.com")) {
            User admin = User.builder()
                    .name("Admin")
                    .email("admin@shopsmart.com")
                    .passwordHash(passwordEncoder.encode("Admin@123"))
                    .role(Role.ADMIN)
                    .build();
            userRepository.save(admin);
            seededAnyUsers = true;
        }

        if (!userRepository.existsByEmail("demo@shopsmart.com")) {
            User demo = User.builder()
                    .name("Demo User")
                    .email("demo@shopsmart.com")
                    .passwordHash(passwordEncoder.encode("Demo@123"))
                    .role(Role.CUSTOMER)
                    .build();
            userRepository.save(demo);
            seededAnyUsers = true;
        }

        if (seededAnyUsers) {
            log.warn("Seed users were created (admin@shopsmart.com, demo@shopsmart.com). These default credentials must be changed in production!");
        }

        boolean seededAnyCategories = false;
        for (String catName : SEED_CATEGORIES) {
            if (!categoryRepository.existsByNameIgnoreCase(catName)) {
                String slug = SlugUtils.toSlug(catName);
                Category category = Category.builder()
                        .name(catName)
                        .slug(slug)
                        .build();
                categoryRepository.save(category);
                seededAnyCategories = true;
            }
        }

        if (seededAnyCategories) {
            log.info("Dev seed categories created (8 categories).");
        }
    }
}
