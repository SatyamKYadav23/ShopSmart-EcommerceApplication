package com.shopsmart.common;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/test-errors")
public class TestErrorController {

    public record TestValidationRequest(
        @NotBlank(message = "must not be blank")
        String name
    ) {}

    @PostMapping("/validation")
    public String testValidation(@Valid @RequestBody TestValidationRequest request) {
        return "ok";
    }

    @GetMapping("/not-found")
    public void testNotFound() {
        throw new ResourceNotFoundException("Item not found");
    }

    @GetMapping("/bad-request")
    public void testBadRequest() {
        throw new BadRequestException("Bad request occurred");
    }

    @GetMapping("/conflict")
    public void testConflict() {
        throw new ConflictException("Conflict occurred");
    }

    @GetMapping("/forbidden")
    public void testForbidden() {
        throw new ForbiddenException("Forbidden access");
    }

    @GetMapping("/data-integrity")
    public void testDataIntegrity() {
        throw new DataIntegrityViolationException("duplicate key value violates unique constraint users_email_key");
    }

    @GetMapping("/access-denied")
    public void testAccessDenied() {
        throw new AccessDeniedException("Access is denied");
    }

    @GetMapping("/generic-error")
    public void testGenericError() {
        throw new RuntimeException("Sensitive internal database connection failed: secret_pw");
    }

    @GetMapping("/type-mismatch")
    public String testTypeMismatch(@RequestParam("count") Integer count) {
        return "count: " + count;
    }
}
