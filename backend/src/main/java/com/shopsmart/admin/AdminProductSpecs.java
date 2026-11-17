package com.shopsmart.admin;

import com.shopsmart.product.Product;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public final class AdminProductSpecs {

    private AdminProductSpecs() {
    }

    public static Specification<Product> filter(
            String q,
            Long categoryId,
            String status
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if ("active".equalsIgnoreCase(status)) {
                predicates.add(cb.isTrue(root.get("active")));
            } else if ("inactive".equalsIgnoreCase(status)) {
                predicates.add(cb.isFalse(root.get("active")));
            }

            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }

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
