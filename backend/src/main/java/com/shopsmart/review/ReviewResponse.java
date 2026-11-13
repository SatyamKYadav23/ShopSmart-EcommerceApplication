package com.shopsmart.review;

import java.time.Instant;

public record ReviewResponse(
        Long id,
        String userName,
        Integer rating,
        String comment,
        Instant createdAt
) {
}
