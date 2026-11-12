package com.shopsmart.wishlist;

import com.shopsmart.product.ProductSummary;
import com.shopsmart.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/wishlist")
@RequiredArgsConstructor
public class WishlistController {

    private final WishlistService wishlistService;

    @GetMapping
    public List<ProductSummary> getWishlist(@AuthenticationPrincipal AuthenticatedUser user) {
        return wishlistService.getWishlist(user.id());
    }

    @GetMapping("/ids")
    public List<Long> getWishlistIds(@AuthenticationPrincipal AuthenticatedUser user) {
        return wishlistService.getWishlistIds(user.id());
    }

    @PostMapping("/{productId}")
    public ResponseEntity<ProductSummary> addToWishlist(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long productId
    ) {
        WishlistAddResult result = wishlistService.addToWishlist(user.id(), productId);
        HttpStatus status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result.product());
    }

    @DeleteMapping("/{productId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeFromWishlist(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long productId
    ) {
        wishlistService.removeFromWishlist(user.id(), productId);
    }
}
