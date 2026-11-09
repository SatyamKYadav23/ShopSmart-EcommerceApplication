package com.shopsmart.security;

import com.shopsmart.user.Role;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String VALID_SECRET = "shopsmart-super-secure-secret-key-that-is-at-least-32-bytes-long";
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret(VALID_SECRET);
        properties.setExpirationMs(3600000L); // 1 hour
        jwtService = new JwtService(properties);
    }

    @Test
    @DisplayName("Valid token round-trips id, email, and role")
    void validTokenRoundTripsIdEmailRole() {
        String token = jwtService.generateToken(42L, "test@shopsmart.com", Role.CUSTOMER);

        AuthenticatedUser user = jwtService.parseToken(token);

        assertThat(user).isNotNull();
        assertThat(user.id()).isEqualTo(42L);
        assertThat(user.email()).isEqualTo("test@shopsmart.com");
        assertThat(user.role()).isEqualTo(Role.CUSTOMER);
    }

    @Test
    @DisplayName("Expired token is rejected with JwtException")
    void expiredTokenRejected() {
        String token = jwtService.generateToken(42L, "test@shopsmart.com", Role.CUSTOMER, Duration.ofSeconds(-10));

        assertThatThrownBy(() -> jwtService.parseToken(token))
                .isInstanceOf(JwtException.class);
    }

    @Test
    @DisplayName("Tampered token signature is rejected with JwtException")
    void tamperedTokenRejected() {
        String token = jwtService.generateToken(42L, "test@shopsmart.com", Role.ADMIN);
        String tamperedToken = token.substring(0, token.length() - 5) + "xyz12";

        assertThatThrownBy(() -> jwtService.parseToken(tamperedToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    @DisplayName("Secret shorter than 32 bytes fails")
    void secretShorterThan32BytesFails() {
        JwtProperties shortProperties = new JwtProperties();
        shortProperties.setSecret("short-secret-less-than-32-b"); // 27 bytes
        shortProperties.setExpirationMs(3600000L);

        assertThatThrownBy(() -> new JwtService(shortProperties))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("at least 32 bytes");

        assertThatThrownBy(shortProperties::validate)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 32 bytes");
    }
}
