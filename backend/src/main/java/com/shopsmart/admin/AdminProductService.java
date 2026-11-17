package com.shopsmart.admin;

import com.shopsmart.admin.dto.AdminProductDetail;
import com.shopsmart.admin.dto.AdminProductSummary;
import com.shopsmart.common.BadRequestException;
import com.shopsmart.common.PageResponse;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.recommendation.RecommendationCacheEvictor;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminProductService {

    private final ProductRepository productRepository;
    private final AdminProductMapper adminProductMapper;
    private final RecommendationCacheEvictor cacheEvictor;

    public PageResponse<AdminProductSummary> getProducts(
            String q,
            Long categoryId,
            String status,
            String sort,
            int page,
            int size
    ) {
        String normalizedStatus = validateAndNormalizeStatus(status);
        validatePagination(page, size);
        Sort sortOrder = resolveSort(sort);

        Specification<Product> spec = AdminProductSpecs.filter(q, categoryId, normalizedStatus);
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        Page<Product> productPage = productRepository.findAll(spec, pageable);
        return PageResponse.from(productPage.map(adminProductMapper::toSummary));
    }

    public AdminProductDetail getProduct(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return adminProductMapper.toDetail(product);
    }

    @Transactional
    public AdminProductDetail restoreProduct(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        if (!product.isActive()) {
            product.setActive(true);
            productRepository.save(product);
        }

        cacheEvictor.evictAllHome();
        cacheEvictor.evictGlobal();

        return adminProductMapper.toDetail(product);
    }

    private String validateAndNormalizeStatus(String status) {
        if (status == null || status.isBlank()) {
            return "all";
        }
        String s = status.trim().toLowerCase();
        if (!s.equals("active") && !s.equals("inactive") && !s.equals("all")) {
            throw new BadRequestException("Invalid status: " + status);
        }
        return s;
    }

    private void validatePagination(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("Page index must not be negative");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("Page size must be between 1 and 50");
        }
    }

    private Sort resolveSort(String sort) {
        if (sort == null || sort.isBlank() || sort.equalsIgnoreCase("newest")) {
            return Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        }
        return switch (sort.toLowerCase()) {
            case "name_asc" -> Sort.by(Sort.Order.asc("name"), Sort.Order.asc("id"));
            case "price_asc" -> Sort.by(Sort.Order.asc("price"), Sort.Order.asc("id"));
            case "price_desc" -> Sort.by(Sort.Order.desc("price"), Sort.Order.asc("id"));
            case "stock_asc" -> Sort.by(Sort.Order.asc("stock"), Sort.Order.asc("id"));
            case "popular" -> Sort.by(Sort.Order.desc("purchaseCount"), Sort.Order.desc("viewCount"), Sort.Order.asc("id"));
            default -> throw new BadRequestException("Unknown sort: " + sort);
        };
    }
}
