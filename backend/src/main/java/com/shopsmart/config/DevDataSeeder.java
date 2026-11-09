package com.shopsmart.config;

import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DevDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    @Value("${shopsmart.seed.enabled:false}")
    private boolean seedEnabled;

    @Override
    public void run(String... args) {
        List<String> activeProfiles = Arrays.asList(environment.getActiveProfiles());
        List<String> defaultProfiles = Arrays.asList(environment.getDefaultProfiles());

        boolean isDev = activeProfiles.contains("dev") || (activeProfiles.isEmpty() && defaultProfiles.contains("dev"));

        if (!isDev && !seedEnabled) {
            log.info("DevDataSeeder skipped: active profile is not dev and seed is not explicitly enabled.");
            return;
        }

        boolean seededAny = false;

        if (!userRepository.existsByEmail("admin@shopsmart.com")) {
            User admin = User.builder()
                    .name("Admin")
                    .email("admin@shopsmart.com")
                    .passwordHash(passwordEncoder.encode("Admin@123"))
                    .role(Role.ADMIN)
                    .build();
            userRepository.save(admin);
            seededAny = true;
        }

        if (!userRepository.existsByEmail("demo@shopsmart.com")) {
            User demo = User.builder()
                    .name("Demo User")
                    .email("demo@shopsmart.com")
                    .passwordHash(passwordEncoder.encode("Demo@123"))
                    .role(Role.CUSTOMER)
                    .build();
            userRepository.save(demo);
            seededAny = true;
        }

        if (seededAny) {
            log.warn("Seed users were created (admin@shopsmart.com, demo@shopsmart.com). These default credentials must be changed in production!");
        }
    }
}
