package com.shopsmart.auth;

import com.shopsmart.user.Role;
import com.shopsmart.user.User;

public record UserDto(
    Long id,
    String name,
    String email,
    Role role
) {
    public static UserDto from(User user) {
        return new UserDto(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
