package com.shopsmart.category;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
    @NotBlank(message = "Name must not be blank")
    @Size(max = 80, message = "Name must not exceed 80 characters")
    String name
) {}
