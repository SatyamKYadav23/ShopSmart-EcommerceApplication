package com.shopsmart.admin;

import com.shopsmart.admin.dto.AdminProductDetail;
import com.shopsmart.admin.dto.AdminProductSummary;
import com.shopsmart.common.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/products")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminProductController {

    private final AdminProductService adminProductService;

    @GetMapping
    public PageResponse<AdminProductSummary> getProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "all") String status,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return adminProductService.getProducts(q, categoryId, status, sort, page, size);
    }

    @GetMapping("/{id}")
    public AdminProductDetail getProduct(@PathVariable Long id) {
        return adminProductService.getProduct(id);
    }

    @PostMapping("/{id}/restore")
    public AdminProductDetail restoreProduct(@PathVariable Long id) {
        return adminProductService.restoreProduct(id);
    }
}
