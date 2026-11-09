package com.shopsmart.auth;

public record AuthResponse(
    String token,
    UserDto user
) {}
