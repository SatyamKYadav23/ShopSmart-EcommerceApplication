package com.shopsmart.product;

import org.springframework.stereotype.Component;

@Component
public class ProductMapper {

    public ProductSummary toSummary(Product p) {
        if (p == null) {
            return null;
        }
        return new ProductSummary(
                p.getId(),
                p.getName(),
                p.getPrice(),
                p.getBrand(),
                p.getCategory() != null ? p.getCategory().getId() : null,
                p.getCategory() != null ? p.getCategory().getName() : null,
                p.getImageUrl(),
                p.getAvgRating(),
                p.getRatingCount(),
                p.getStock()
        );
    }

    public ProductDetail toDetail(Product p) {
        if (p == null) {
            return null;
        }
        return new ProductDetail(
                p.getId(),
                p.getName(),
                p.getPrice(),
                p.getBrand(),
                p.getCategory() != null ? p.getCategory().getId() : null,
                p.getCategory() != null ? p.getCategory().getName() : null,
                p.getImageUrl(),
                p.getAvgRating(),
                p.getRatingCount(),
                p.getStock(),
                p.getDescription(),
                p.getViewCount(),
                p.getPurchaseCount(),
                p.getCreatedAt()
        );
    }
}
