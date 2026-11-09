package com.shopsmart.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc(addFilters = false)
class GlobalExceptionHandlerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Validation failure returns 400 with populated fieldErrors")
    void validationFailureReturns400WithFieldErrors() throws Exception {
        mockMvc.perform(post("/api/test-errors/validation")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/validation"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors", hasSize(1)))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("name"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("must not be blank"));
    }

    @Test
    @DisplayName("ResourceNotFoundException returns 404 and standard error body")
    void resourceNotFoundReturns404() throws Exception {
        mockMvc.perform(get("/api/test-errors/not-found"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Item not found"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/not-found"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("BadRequestException returns 400 and standard error body")
    void badRequestReturns400() throws Exception {
        mockMvc.perform(get("/api/test-errors/bad-request"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Bad request occurred"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/bad-request"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("ConflictException returns 409 and standard error body")
    void conflictReturns409() throws Exception {
        mockMvc.perform(get("/api/test-errors/conflict"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.message").value("Conflict occurred"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/conflict"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("ForbiddenException returns 403 and standard error body")
    void forbiddenReturns403() throws Exception {
        mockMvc.perform(get("/api/test-errors/forbidden"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("Forbidden access"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/forbidden"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("DataIntegrityViolationException returns 409 with generic message without leaking details")
    void dataIntegrityViolationReturns409() throws Exception {
        mockMvc.perform(get("/api/test-errors/data-integrity"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.message").value("Data conflict"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/data-integrity"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("AccessDeniedException returns 403 and standard error body")
    void accessDeniedReturns403() throws Exception {
        mockMvc.perform(get("/api/test-errors/access-denied"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("Access denied"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/access-denied"))
                .andExpect(jsonPath("$.timestamp").isString());
    }

    @Test
    @DisplayName("Malformed JSON returns 400 with message Malformed JSON request")
    void malformedJsonReturns400() throws Exception {
        mockMvc.perform(post("/api/test-errors/validation")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{invalid json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Malformed JSON request"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/validation"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("MethodArgumentTypeMismatch returns 400 with parameter name")
    void typeMismatchReturns400() throws Exception {
        mockMvc.perform(get("/api/test-errors/type-mismatch").param("count", "not-a-number"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Invalid parameter: count"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/type-mismatch"))
                .andExpect(jsonPath("$.timestamp").isString());
    }

    @Test
    @DisplayName("Generic RuntimeException returns 500 without leaking exception message")
    void genericExceptionReturns500WithoutLeakingMessage() throws Exception {
        mockMvc.perform(get("/api/test-errors/generic-error"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.error").value("Internal Server Error"))
                .andExpect(jsonPath("$.message").value("Internal server error"))
                .andExpect(jsonPath("$.path").value("/api/test-errors/generic-error"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.message", not(containsString("secret_pw"))));
    }

    @Test
    @DisplayName("Unknown route returns 404 standard body")
    void unknownRouteReturns404() throws Exception {
        mockMvc.perform(get("/api/does-not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Resource not found"))
                .andExpect(jsonPath("$.path").value("/api/does-not-exist"))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    @DisplayName("Unsupported HTTP method returns 405 standard body")
    void unsupportedMethodReturns405() throws Exception {
        mockMvc.perform(post("/api/ping"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("Method Not Allowed"))
                .andExpect(jsonPath("$.path").value("/api/ping"))
                .andExpect(jsonPath("$.timestamp").isString());
    }
}
