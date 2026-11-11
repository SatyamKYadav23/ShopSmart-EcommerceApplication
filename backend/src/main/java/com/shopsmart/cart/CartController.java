package com.shopsmart.cart;

import com.shopsmart.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;

    @GetMapping
    public CartResponse getCart(@AuthenticationPrincipal AuthenticatedUser user) {
        return cartService.getCart(user.id());
    }

    @PostMapping("/items")
    public CartResponse addItem(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody AddCartItemRequest request
    ) {
        return cartService.addItem(user.id(), request);
    }

    @PutMapping("/items/{itemId}")
    public CartResponse updateItem(
            @PathVariable Long itemId,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody UpdateCartItemRequest request
    ) {
        return cartService.updateItem(user.id(), itemId, request);
    }

    @DeleteMapping("/items/{itemId}")
    public CartResponse deleteItem(
            @PathVariable Long itemId,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return cartService.deleteItem(user.id(), itemId);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clearCart(@AuthenticationPrincipal AuthenticatedUser user) {
        cartService.clearCart(user.id());
    }
}
