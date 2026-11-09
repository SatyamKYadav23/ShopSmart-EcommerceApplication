package com.shopsmart.category;

public record CategoryResponse(
    Long id,
    String name,
    String slug,
    long productCount
) {}
