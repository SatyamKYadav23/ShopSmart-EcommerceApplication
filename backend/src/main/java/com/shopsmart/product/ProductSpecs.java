package com.shopsmart.product;

import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

public final class ProductSpecs {

    private ProductSpecs() {
    }

    public static Specification<Product> filter(
            String q,
            Long categoryId,
            String brand,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minRating
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // Always only active products
            predicates.add(cb.isTrue(root.get("active")));

            // Exact category filter
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }

            // Case-insensitive exact brand match
            if (brand != null && !brand.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("brand")), brand.trim().toLowerCase()));
            }

            // Inclusive minPrice
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            }

            // Inclusive maxPrice
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            }

            // Inclusive minRating (avg_rating >= minRating)
            if (minRating != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("avgRating"), minRating));
            }

            // Search query q: trimmed, blank ignored, case-insensitive contains match on name OR brand
            // %, _ and \ are escaped to be treated literally
            if (q != null && !q.trim().isBlank()) {
                String trimmed = q.trim();
                String escaped = trimmed.replace("\\", "\\\\")
                        .replace("%", "\\%")
                        .replace("_", "\\_")
                        .toLowerCase();
                String pattern = "%" + escaped + "%";

                Predicate nameMatch = cb.like(cb.lower(root.get("name")), pattern, '\\');
                Predicate brandMatch = cb.like(cb.lower(root.get("brand")), pattern, '\\');
                predicates.add(cb.or(nameMatch, brandMatch));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
