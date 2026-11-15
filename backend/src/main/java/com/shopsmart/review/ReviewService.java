package com.shopsmart.review;

import com.shopsmart.common.ConflictException;
import com.shopsmart.common.PageResponse;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> getProductReviews(Long productId, Pageable pageable) {
        Page<Review> page = reviewRepository.findByProductId(productId, pageable);
        if (page.getTotalElements() == 0) {
            if (!productRepository.existsByIdAndActiveTrue(productId)) {
                throw new ResourceNotFoundException("Product not found with id: " + productId);
            }
        }

        List<ReviewResponse> dtoList = page.getContent().stream()
                .map(r -> new ReviewResponse(
                        r.getId(),
                        r.getUser().getName(),
                        r.getRating() != null ? (int) r.getRating() : null,
                        r.getComment(),
                        r.getCreatedAt()
                ))
                .toList();

        return new PageResponse<>(
                dtoList,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isLast()
        );
    }

    @Transactional(readOnly = true)
    public Optional<ReviewResponse> getMyReview(Long userId, Long productId) {
        return reviewRepository.findByUserIdAndProductId(userId, productId)
                .map(r -> new ReviewResponse(
                        r.getId(),
                        r.getUser().getName(),
                        r.getRating() != null ? (int) r.getRating() : null,
                        r.getComment(),
                        r.getCreatedAt()
                ));
    }

    @Transactional
    public ReviewResponse createReview(Long userId, Long productId, ReviewRequest request) {
        Product product = productRepository.findById(productId)
                .filter(Product::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));

        if (reviewRepository.existsByUserIdAndProductId(userId, productId)) {
            throw new ConflictException("You have already reviewed this product");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        Review review = Review.builder()
                .user(user)
                .product(product)
                .rating(request.rating().shortValue())
                .comment(request.comment())
                .build();

        review = reviewRepository.saveAndFlush(review);

        productRepository.updateRatingOnCreate(product.getId(), BigDecimal.valueOf(request.rating()));

        return new ReviewResponse(
                review.getId(),
                user.getName(),
                (int) review.getRating(),
                review.getComment(),
                review.getCreatedAt()
        );
    }

    @Transactional
    public ReviewResponse updateReview(Long userId, Long reviewId, ReviewRequest request) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found with id: " + reviewId));

        if (!review.getUser().getId().equals(userId)) {
            throw new ResourceNotFoundException("Review not found with id: " + reviewId);
        }

        int oldRating = review.getRating().intValue();
        int newRating = request.rating();

        review.setRating((short) newRating);
        review.setComment(request.comment());
        review = reviewRepository.saveAndFlush(review);

        if (oldRating != newRating) {
            productRepository.updateRatingOnUpdate(
                    review.getProduct().getId(),
                    BigDecimal.valueOf(oldRating),
                    BigDecimal.valueOf(newRating)
            );
        }

        return new ReviewResponse(
                review.getId(),
                review.getUser().getName(),
                (int) review.getRating(),
                review.getComment(),
                review.getCreatedAt()
        );
    }
}
