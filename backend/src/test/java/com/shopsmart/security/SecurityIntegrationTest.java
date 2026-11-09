package com.shopsmart.security;

import com.shopsmart.user.Role;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Duration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Test
    @DisplayName("No token on protected path returns 401 with standard ApiError body")
    void noTokenOnProtectedPath_returns401WithApiError() throws Exception {
        mockMvc.perform(get("/api/_test/secured"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.path").value("/api/_test/secured"))
                .andExpect(jsonPath("$.timestamp").isString());
    }

    @Test
    @DisplayName("Garbage token on protected path returns 401 with standard ApiError body")
    void garbageTokenOnProtectedPath_returns401() throws Exception {
        mockMvc.perform(get("/api/_test/secured")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid-garbage-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.path").value("/api/_test/secured"));
    }

    @Test
    @DisplayName("Expired token on protected path returns 401 with standard ApiError body")
    void expiredTokenOnProtectedPath_returns401() throws Exception {
        String expiredToken = jwtService.generateToken(1L, "expired@example.com", Role.CUSTOMER, Duration.ofSeconds(-10));

        mockMvc.perform(get("/api/_test/secured")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.path").value("/api/_test/secured"));
    }

    @Test
    @DisplayName("CUSTOMER token on secured path returns 200")
    void customerTokenOnSecuredPath_returns200() throws Exception {
        String token = jwtService.generateToken(10L, "customer@example.com", Role.CUSTOMER);

        mockMvc.perform(get("/api/_test/secured")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("secured content"));
    }

    @Test
    @DisplayName("CUSTOMER token on admin path returns 403 with standard ApiError body")
    void customerTokenOnAdminPath_returns403WithApiError() throws Exception {
        String token = jwtService.generateToken(10L, "customer@example.com", Role.CUSTOMER);

        mockMvc.perform(get("/api/admin/_test")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("Access denied"))
                .andExpect(jsonPath("$.path").value("/api/admin/_test"))
                .andExpect(jsonPath("$.timestamp").isString());
    }

    @Test
    @DisplayName("ADMIN token on admin path returns 200")
    void adminTokenOnAdminPath_returns200() throws Exception {
        String token = jwtService.generateToken(1L, "admin@example.com", Role.ADMIN);

        mockMvc.perform(get("/api/admin/_test")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("admin content"));
    }

    @Test
    @DisplayName("GET /api/ping works with no token (public access)")
    void pingWithNoToken_returns200() throws Exception {
        mockMvc.perform(get("/api/ping"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    @DisplayName("GET /api/ping works with garbage token (anonymous fallback)")
    void pingWithGarbageToken_returns200() throws Exception {
        mockMvc.perform(get("/api/ping")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid-garbage-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    @DisplayName("GET /api/products without token is not 401 (permitted; returns 404 since endpoint unmapped)")
    void getProductsWithoutToken_isNot401() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"));
    }
}
