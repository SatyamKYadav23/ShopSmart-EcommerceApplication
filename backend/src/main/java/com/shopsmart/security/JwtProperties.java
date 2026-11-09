package com.shopsmart.security;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.nio.charset.StandardCharsets;

@Configuration
@ConfigurationProperties(prefix = "shopsmart.jwt")
@Getter
@Setter
public class JwtProperties {

    private String secret;
    private long expirationMs = 86400000L;

    public JwtProperties() {}

    public JwtProperties(String secret, long expirationMs) {
        this.secret = secret;
        this.expirationMs = expirationMs;
        validate();
    }

    @PostConstruct
    public void validate() {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT secret must be at least 32 bytes (256 bits) long");
        }
    }
}
