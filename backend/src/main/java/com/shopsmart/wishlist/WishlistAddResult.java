package com.shopsmart.wishlist;

import com.shopsmart.product.ProductSummary;

public record WishlistAddResult(
        ProductSummary product,
        boolean created
) {
}
