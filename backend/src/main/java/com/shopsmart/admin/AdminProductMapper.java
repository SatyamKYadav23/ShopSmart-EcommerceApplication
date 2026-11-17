package com.shopsmart.admin;

import com.shopsmart.admin.dto.AdminProductDetail;
import com.shopsmart.admin.dto.AdminProductSummary;
import com.shopsmart.product.Product;
import org.springframework.stereotype.Component;

@Component
public class AdminProductMapper {

    public AdminProductSummary toSummary(Product p) {
        if (p == null) {
            return null;
        }
        return new AdminProductSummary(
                p.getId(),
                p.getName(),
                p.getBrand(),
                p.getCategory() != null ? p.getCategory().getId() : null,
                p.getCategory() != null ? p.getCategory().getName() : null,
                p.getPrice(),
                p.getStock(),
                p.isActive(),
                p.getImageUrl(),
                p.getAvgRating(),
                p.getRatingCount(),
                p.getViewCount(),
                p.getPurchaseCount(),
                p.getCreatedAt()
        );
    }

    public AdminProductDetail toDetail(Product p) {
        if (p == null) {
            return null;
        }
        return new AdminProductDetail(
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
                p.getCreatedAt(),
                p.isActive()
        );
    }
}
