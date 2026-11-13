package com.shopsmart.recommendation;

public record CategoryAffinityDto(
        Long id,
        String name,
        double affinity
) {
}
