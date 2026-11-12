package com.shopsmart.order;

import com.shopsmart.common.PageResponse;
import com.shopsmart.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDetail placeOrder(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody PlaceOrderRequest request
    ) {
        return orderService.placeOrder(user.id(), request);
    }

    @GetMapping
    public PageResponse<OrderSummary> getOrders(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return orderService.getOrders(user.id(), page, size);
    }

    @GetMapping("/{id}")
    public OrderDetail getOrder(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id
    ) {
        return orderService.getOrder(user.id(), id);
    }

    @PostMapping("/{id}/cancel")
    public OrderDetail cancelOrder(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id
    ) {
        return orderService.cancelOrder(user.id(), id);
    }
}
