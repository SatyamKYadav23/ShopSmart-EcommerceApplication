package com.shopsmart.security;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class TestSecurityController {

    @GetMapping("/api/_test/secured")
    public ResponseEntity<Map<String, String>> secured() {
        return ResponseEntity.ok(Map.of("message", "secured content"));
    }

    @GetMapping("/api/admin/_test")
    public ResponseEntity<Map<String, String>> adminSecured() {
        return ResponseEntity.ok(Map.of("message", "admin content"));
    }
}
