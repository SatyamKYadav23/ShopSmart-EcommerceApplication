package com.shopsmart.product;

import com.shopsmart.common.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    @GetMapping
    public PageResponse<ProductSummary> getProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return productService.getProducts(q, categoryId, brand, minPrice, maxPrice, minRating, sort, page, size);
    }

    @GetMapping("/brands")
    public List<String> getBrands(@RequestParam(required = false) Long categoryId) {
        return productService.getBrands(categoryId);
    }

    @GetMapping("/{id}")
    public ProductDetail getProduct(@PathVariable Long id) {
        return productService.getProduct(id);
    }
}
