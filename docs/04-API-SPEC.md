# 04 — REST API Specification

Base path: `/api`. JSON. Auth: `Authorization: Bearer <jwt>` where marked 🔒. Admin only: 🛡.

## Standard Error Body
```json
{ "timestamp": "2026-11-04T10:15:30Z", "status": 400, "error": "Bad Request",
  "message": "Validation failed", "path": "/api/auth/register",
  "fieldErrors": [ { "field": "email", "message": "must be a valid email" } ] }
```
Status codes: 200, 201, 204, 400 (validation), 401, 403, 404, 409 (conflict), 500.

## Pagination Response
```json
{ "content": [ ... ], "page": 0, "size": 12, "totalElements": 120, "totalPages": 10, "last": false }
```

## 1. Auth
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /auth/register | `{name,email,password}` (password >= 8) | 201 `{token, user}` |
| POST | /auth/login | `{email,password}` | 200 `{token, user}` |
| GET 🔒 | /auth/me | – | `{id,name,email,role}` |

## 2. Categories
| GET | /categories | – | `[ {id,name,slug,productCount} ]` |
| POST 🛡 | /categories | `{name}` | 201 category |
| PUT 🛡 | /categories/{id} | `{name}` | category |
| DELETE 🛡 | /categories/{id} | – | 204 (409 if has products) |

## 3. Products
| GET | /products | query: `q, categoryId, brand, minPrice, maxPrice, minRating, sort (price_asc,price_desc,rating,newest,popular), page, size` | PageResponse<ProductSummary> |
| GET | /products/{id} | – | ProductDetail |
| GET | /products/brands?categoryId= | – | `[string]` |
| POST 🛡 | /products | ProductRequest | 201 ProductDetail |
| PUT 🛡 | /products/{id} | ProductRequest | ProductDetail |
| DELETE 🛡 | /products/{id} | – | 204 (soft delete: active=false) |

ProductSummary: `{id,name,price,brand,categoryId,categoryName,imageUrl,avgRating,ratingCount,stock}`
ProductDetail: ProductSummary + `{description, viewCount, purchaseCount, createdAt}`
ProductRequest: `{name,description,price,brand,categoryId,stock,imageUrl}`

## 4. Cart 🔒
| GET | /cart | – | `{items:[{id,product:ProductSummary,quantity,lineTotal}], subtotal, itemCount}` |
| POST | /cart/items | `{productId,quantity}` | cart (adds or increments) |
| PUT | /cart/items/{itemId} | `{quantity}` | cart |
| DELETE | /cart/items/{itemId} | – | cart |
| DELETE | /cart | – | 204 |
Rules: quantity 1..stock, else 400.

## 5. Wishlist 🔒
| GET | /wishlist | – | `[ProductSummary]` |
| POST | /wishlist/{productId} | – | 201 |
| DELETE | /wishlist/{productId} | – | 204 |

## 6. Orders
| POST 🔒 | /orders | `{paymentMethod, shippingName, shippingPhone, shippingAddress}` | 201 OrderDetail (from cart, clears cart) |
| GET 🔒 | /orders | page,size | PageResponse<OrderSummary> |
| GET 🔒 | /orders/{id} | – | OrderDetail (own orders only) |
| POST 🔒 | /orders/{id}/cancel | – | OrderDetail (only if PLACED; restores stock) |
| GET 🛡 | /admin/orders | status,page,size | PageResponse<OrderSummary> |
| PUT 🛡 | /admin/orders/{id}/status | `{status}` | OrderDetail |
OrderSummary: `{id,status,totalAmount,itemCount,createdAt}`. OrderDetail: summary + items `[{productId,name,imageUrl,quantity,unitPrice}]` + shipping + paymentMethod.

## 7. Reviews
| GET | /products/{id}/reviews | page,size | PageResponse<Review> `{id,userName,rating,comment,createdAt}` |
| POST 🔒 | /products/{id}/reviews | `{rating,comment}` | 201 (409 if already reviewed) |
| PUT 🔒 | /reviews/{id} | `{rating,comment}` | own review only |

## 8. Events 🔒
| POST | /events | `{productId, type}` type ∈ VIEW, WISHLIST, CART | 202 Accepted |
PURCHASE events are created server-side during order placement. VIEW events from the same user+product within 30 minutes are de-duplicated.

## 9. Recommendations
| GET (public; personalized if token present) | /recommendations/home | – | HomeRecommendations |
| GET | /recommendations/trending?limit=12 | – | `[RecommendedProduct]` |
| GET | /recommendations/new-arrivals?limit=12 | – | `[RecommendedProduct]` |
| GET | /recommendations/similar/{productId}?limit=8 | – | `[RecommendedProduct]` |
HomeRecommendations:
```json
{ "personalized": true,
  "sections": [
    { "key": "RECOMMENDED_FOR_YOU", "title": "Recommended for You", "items": [ RecommendedProduct ] },
    { "key": "BECAUSE_YOU_VIEWED", "title": "Because you viewed Shoes", "items": [ ... ] },
    { "key": "TRENDING", "title": "Trending Now", "items": [ ... ] },
    { "key": "NEW_ARRIVALS", "title": "New Arrivals", "items": [ ... ] } ] }
```
RecommendedProduct: ProductSummary + `{score (0-100, rounded), reason}`.
Guests / cold start: `personalized=false`, only TRENDING and NEW_ARRIVALS.

## 10. Admin Stats 🛡
| GET | /admin/stats | – | `{totalUsers,totalOrders,totalRevenue,lowStockCount,topProducts:[{productId,name,purchaseCount}], ordersByStatus:{...}}` |

## 11. Swagger
Expose OpenAPI UI at `/swagger-ui.html` (springdoc-openapi) in dev profile.
