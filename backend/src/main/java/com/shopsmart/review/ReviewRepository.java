package com.shopsmart.review;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {

    @EntityGraph(attributePaths = {"user"})
    @Query(value = "SELECT r FROM Review r WHERE r.product.id = :productId AND r.product.active = true",
           countQuery = "SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.product.active = true")
    Page<Review> findByProductId(@Param("productId") Long productId, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"user", "product"})
    Optional<Review> findById(Long id);

    boolean existsByUserIdAndProductId(Long userId, Long productId);

    @EntityGraph(attributePaths = {"user"})
    Optional<Review> findByUserIdAndProductId(Long userId, Long productId);

    long countByProductId(Long productId);
}
