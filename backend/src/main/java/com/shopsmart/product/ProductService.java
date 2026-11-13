package com.shopsmart.product;

import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.common.BadRequestException;
import com.shopsmart.common.PageResponse;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.recommendation.RecommendationCacheEvictor;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ProductMapper productMapper;
    private final RecommendationCacheEvictor cacheEvictor;

    public PageResponse<ProductSummary> getProducts(
            String q,
            Long categoryId,
            String brand,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minRating,
            String sort,
            int page,
            int size
    ) {
        validateParams(page, size, minPrice, maxPrice, minRating);
        Sort sortOrder = resolveSort(sort);

        Specification<Product> spec = ProductSpecs.filter(q, categoryId, brand, minPrice, maxPrice, minRating);
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        Page<Product> productPage = productRepository.findAll(spec, pageable);
        return PageResponse.from(productPage.map(productMapper::toSummary));
    }

    public ProductDetail getProduct(Long id) {
        Product product = productRepository.findById(id)
                .filter(Product::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return productMapper.toDetail(product);
    }

    public List<String> getBrands(Long categoryId) {
        if (categoryId != null) {
            return productRepository.findDistinctBrandsByCategoryId(categoryId);
        }
        return productRepository.findDistinctBrands();
    }

    @Transactional
    public ProductDetail createProduct(ProductRequest request) {
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new BadRequestException("Category not found with id: " + request.categoryId()));

        BigDecimal normalizedPrice = request.price().setScale(2, RoundingMode.HALF_UP);

        Product product = Product.builder()
                .name(request.name())
                .description(request.description())
                .price(normalizedPrice)
                .brand(request.brand())
                .category(category)
                .stock(request.stock())
                .imageUrl(request.imageUrl())
                .avgRating(BigDecimal.ZERO.setScale(2))
                .ratingCount(0)
                .viewCount(0L)
                .purchaseCount(0L)
                .active(true)
                .createdAt(Instant.now())
                .build();

        Product saved = productRepository.save(product);
        cacheEvictor.evictAllHome();
        cacheEvictor.evictGlobal();
        return productMapper.toDetail(saved);
    }

    @Transactional
    public ProductDetail updateProduct(Long id, ProductRequest request) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new BadRequestException("Category not found with id: " + request.categoryId()));

        BigDecimal normalizedPrice = request.price().setScale(2, RoundingMode.HALF_UP);

        product.setName(request.name());
        product.setDescription(request.description());
        product.setPrice(normalizedPrice);
        product.setBrand(request.brand());
        product.setCategory(category);
        product.setStock(request.stock());
        product.setImageUrl(request.imageUrl());

        Product updated = productRepository.save(product);
        cacheEvictor.evictAllHome();
        cacheEvictor.evictGlobal();
        return productMapper.toDetail(updated);
    }

    @Transactional
    public void deleteProduct(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        product.setActive(false);
        productRepository.save(product);
        cacheEvictor.evictAllHome();
        cacheEvictor.evictGlobal();
    }

    private void validateParams(
            int page,
            int size,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minRating
    ) {
        if (page < 0) {
            throw new BadRequestException("Page index must not be negative");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("Page size must be between 1 and 50");
        }
        if (minPrice != null && minPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("minPrice must not be negative");
        }
        if (maxPrice != null && maxPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("maxPrice must not be negative");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BadRequestException("minPrice must not be greater than maxPrice");
        }
        if (minRating != null && (minRating.compareTo(BigDecimal.ZERO) < 0 || minRating.compareTo(BigDecimal.valueOf(5)) > 0)) {
            throw new BadRequestException("minRating must be between 0 and 5");
        }
    }

    private Sort resolveSort(String sort) {
        if (sort == null || sort.isBlank() || sort.equalsIgnoreCase("newest")) {
            return Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        }
        return switch (sort.toLowerCase()) {
            case "price_asc" -> Sort.by(Sort.Order.asc("price"), Sort.Order.asc("id"));
            case "price_desc" -> Sort.by(Sort.Order.desc("price"), Sort.Order.asc("id"));
            case "rating" -> Sort.by(Sort.Order.desc("avgRating"), Sort.Order.desc("ratingCount"), Sort.Order.asc("id"));
            case "popular" -> Sort.by(Sort.Order.desc("purchaseCount"), Sort.Order.desc("viewCount"), Sort.Order.asc("id"));
            default -> throw new BadRequestException("Unknown sort value: " + sort);
        };
    }
}
