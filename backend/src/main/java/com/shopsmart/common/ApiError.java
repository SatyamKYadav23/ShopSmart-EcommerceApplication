package com.shopsmart.common;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.List;

public record ApiError(
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    Instant timestamp,
    int status,
    String error,
    String message,
    String path,
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    List<FieldErrorDetail> fieldErrors
) {
    public ApiError(int status, String error, String message, String path) {
        this(Instant.now(), status, error, message, path, null);
    }

    public ApiError(int status, String error, String message, String path, List<FieldErrorDetail> fieldErrors) {
        this(Instant.now(), status, error, message, path, fieldErrors);
    }
}
