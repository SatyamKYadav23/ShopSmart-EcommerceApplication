package com.shopsmart.security;

import com.shopsmart.user.Role;

public record AuthenticatedUser(
    Long id,
    String email,
    Role role
) {}
