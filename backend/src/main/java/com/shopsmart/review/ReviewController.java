package com.shopsmart.review;

import com.shopsmart.common.BadRequestException;
import com.shopsmart.common.PageResponse;
import com.shopsmart.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @GetMapping("/api/products/{id}/reviews")
    public PageResponse<ReviewResponse> getProductReviews(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        if (page < 0) {
            throw new BadRequestException("Page index must not be negative");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("Page size must be between 1 and 50");
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        return reviewService.getProductReviews(id, pageable);
    }

    @GetMapping("/api/reviews/mine")
    public ResponseEntity<ReviewResponse> getMyReview(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) Long productId
    ) {
        if (productId == null) {
            throw new BadRequestException("productId parameter is required");
        }
        return reviewService.getMyReview(user.id(), productId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/api/products/{id}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse createReview(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody ReviewRequest request
    ) {
        return reviewService.createReview(user.id(), id, request);
    }

    @PutMapping("/api/reviews/{id}")
    public ReviewResponse updateReview(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody ReviewRequest request
    ) {
        return reviewService.updateReview(user.id(), id, request);
    }
}
