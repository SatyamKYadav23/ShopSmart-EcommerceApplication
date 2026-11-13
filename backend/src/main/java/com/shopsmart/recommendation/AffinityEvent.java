package com.shopsmart.recommendation;

import com.shopsmart.event.EventType;

import java.time.Instant;

public record AffinityEvent(
        EventType type,
        Instant createdAt,
        Long productId,
        Long categoryId,
        String brand,
        String categoryName
) {
    public AffinityEvent(EventType type, Instant createdAt, long productId, long categoryId, String brand) {
        this(type, createdAt, productId, categoryId, brand, null);
    }
}
