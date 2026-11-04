package com.shopsmart.common;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/ping")
public class PingController {

    public record PingResponse(String status, String service, String time) {}

    @GetMapping
    public PingResponse ping() {
        return new PingResponse("ok", "shopsmart-api", Instant.now().toString());
    }
}

