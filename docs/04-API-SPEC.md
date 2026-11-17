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
| GET 🛡 | /admin/products | query: `q, categoryId, status (active,inactive,all; default all), sort (newest,name_asc,price_asc,price_desc,stock_asc,popular; default newest), page (default 0), size (default 10, range 1..50)` | PageResponse<AdminProductSummary> |
| GET 🛡 | /admin/products/{id} | – | AdminProductDetail |
| POST 🛡 | /admin/products/{id}/restore | – | AdminProductDetail |

ProductSummary: `{id,name,price,brand,categoryId,categoryName,imageUrl,avgRating,ratingCount,stock}`
ProductDetail: ProductSummary + `{description, viewCount, purchaseCount, createdAt}`
AdminProductSummary: `{id,name,brand,categoryId,categoryName,price,stock,active,imageUrl,avgRating,ratingCount,viewCount,purchaseCount,createdAt}`
AdminProductDetail: ProductDetail + `{active}`
ProductRequest: `{name,description,price,brand,categoryId,stock,imageUrl}`

## 4. Cart 🔒
| GET | /cart | – | `{items:[{id,product:ProductSummary,quantity,lineTotal}], subtotal, itemCount}` |
| POST | /cart/items | `{productId,quantity}` | cart (adds or increments) |
| PUT | /cart/items/{itemId} | `{quantity}` | cart |
| DELETE | /cart/items/{itemId} | – | cart |
| DELETE | /cart | – | 204 |
Rules:
- Every endpoint returns 200 with the full updated cart, except DELETE /api/cart which returns 204.
- `itemCount` is the total quantity across all active lines (not the number of lines).
- `lineTotal` = price × quantity and `subtotal` = sum of lineTotals, both formatted to scale 2.
- Lines of inactive products are left out of GET /cart and totals (do not delete them in a GET).
- DELETE /api/cart removes all user's lines, including hidden inactive ones.
- Another user's item id returns 404 (never reveal other users' items).
- Quantity must be 1..stock: stock 0 returns 400 with message "Out of stock"; quantity above available stock returns 400 with message "Only N left in stock".
- Unique (user_id, product_id) race is handled by retrying once inside the service.
- Unauthenticated requests return 401.

## 5. Wishlist 🔒
| GET | /wishlist | – | 200 `[ProductSummary]` |
| GET | /wishlist/ids | – | 200 `[number]` |
| POST | /wishlist/{productId} | – | 201 ProductSummary (newly added) / 200 ProductSummary (already in wishlist) |
| DELETE | /wishlist/{productId} | – | 204 |
Rules:
- Wishlist belongs to the authenticated user in the principal.
- GET /wishlist returns a JSON array of ProductSummary, most recently added first (addedAt desc, id desc). Products that are inactive are left out. Not paginated.
- GET /wishlist/ids returns a JSON array of product ids (numbers), same order and same inactive filtering.
- POST /api/wishlist/{productId}: product must exist and be active, otherwise 404. If newly added returns 201; if already in user's wishlist returns 200 and creates nothing (idempotent). Both return ProductSummary. Unique (user_id, product_id) race is handled by treating constraint violation as "already added".
- DELETE /api/wishlist/{productId}: always returns 204 for an authenticated user (idempotent: removing something not present or unknown product id returns 204). Only caller's own row is ever removed.
- Unauthenticated requests return 401.

## 6. Orders
| Method | Path | Body | Response |
|---|---|---|---|
| POST 🔒 | /orders | `PlaceOrderRequest` `{paymentMethod, shippingName, shippingPhone, shippingAddress}` | 201 OrderDetail (from cart, clears cart) |
| GET 🔒 | /orders | page,size | PageResponse<OrderSummary> (own orders only) |
| GET 🔒 | /orders/{id} | – | 200 OrderDetail (own orders only) |
| POST 🔒 | /orders/{id}/cancel | – | 200 OrderDetail (only if PLACED; restores stock) |
| GET 🛡 | /admin/orders | status,page,size | PageResponse<AdminOrderSummary> (all users) |
| GET 🛡 | /admin/orders/{id} | – | 200 OrderDetail (any order) |
| PUT 🛡 | /admin/orders/{id}/status | `UpdateOrderStatusRequest` `{status}` | 200 OrderDetail |

DTOs:
- OrderSummary: `{id,status,totalAmount,itemCount,createdAt}`.
- AdminOrderSummary: `{id,status,totalAmount,itemCount,createdAt,customerName,customerEmail}`.
- OrderDetail: `{id,status,totalAmount,itemCount,createdAt,paymentMethod,shippingName,shippingPhone,shippingAddress,items:[{productId,name,imageUrl,quantity,unitPrice}]}`.
- UpdateOrderStatusRequest: `{status}` validated with `@NotNull` and `@Pattern(regexp = "^(PLACED|SHIPPED|DELIVERED|CANCELLED)$")`.

Validation & Pagination:
- `page`: default 0, page < 0 returns 400 with message "Page index must not be negative".
- `size`: default 10, size not in 1..50 returns 400 with message "Page size must be between 1 and 50".
- Sorting: newest first (`createdAt desc, id desc`).
- Admin `status` query filter: optional; unknown status value returns 400 with message "Invalid status: <status>".
- `PlaceOrderRequest` validation:
  - `paymentMethod`: required, must match `COD|DUMMY_CARD` (returns 400 with fieldErrors entry for paymentMethod). No card data is accepted or stored.
  - `shippingName`: @NotBlank, max 100 characters.
  - `shippingPhone`: @NotBlank, optional leading `+` followed by 7-15 digits, spaces and hyphens allowed, max 20 characters.
  - `shippingAddress`: @NotBlank, min 10 and max 400 characters.

Order placement rules:
- Loads user's active cart lines in ascending product-id order and locks products with PESSIMISTIC_WRITE. Inactive cart lines are ignored.
- If no usable lines remain in cart: returns 400 with message "Cart is empty".
- If any line quantity exceeds available stock: returns 409 Conflict with message "Insufficient stock for '<product name>' (available N)". No changes are saved (atomic rollback).
- On success: decrements stock by quantity, increments purchase_count by quantity, creates order (status PLACED) and order items with unit_price snapshot, records one PURCHASE UserEvent per line, and deletes all user's cart lines (including inactive ones). Returns 201 OrderDetail.
- GET /orders/{id}: returns 200 OrderDetail for the caller's own order. Any other user's order (including admin) and unknown ids return 404.

Cancellation rules (customer & admin PLACED -> CANCELLED):
- Customer cancel (`POST /orders/{id}/cancel`): only caller's own order (anyone else's, admins included, returns 404). Only a PLACED order can be cancelled; any other status returns 409 "Order can no longer be cancelled".
- Shared cancellation execution:
  - Locks the order row first (PESSIMISTIC_WRITE) and re-checks status == PLACED.
  - Locks products in ascending ID order (PESSIMISTIC_WRITE).
  - For each order item, adds quantity back to stock and subtracts quantity from purchase_count (never below 0).
  - Sets order status to CANCELLED.
  - Existing PURCHASE events remain in place.
  - Concurrent cancellation requests on the same order result in exactly one 200 and one 409 (stock restored exactly once).

Admin status transitions:
- Allowed transitions ONLY:
  - `PLACED -> SHIPPED`
  - `SHIPPED -> DELIVERED`
  - `PLACED -> CANCELLED` (triggers shared cancellation logic, restoring stock)
- Any other transition (including setting the same status again) returns 409 Conflict with message "Invalid status transition from X to Y".
- Unknown status value returns 400; missing order returns 404.

Authorization:
- Customer order endpoints (/api/orders/**) require authentication (anonymous 401).
- Admin endpoints (/api/admin/orders/**) require ADMIN role (anonymous 401, customer 403).

## 7. Reviews
| Method | Path | Body / Query | Response |
|---|---|---|---|
| GET | /products/{id}/reviews | `page` (default 0), `size` (default 10, range 1..50) | `PageResponse<ReviewResponse>` `{content: [{id, userName, rating, comment, createdAt}], ...}` |
| GET 🔒 | /reviews/mine | query: `productId` | 200 OK `ReviewResponse` or 204 No Content |
| POST 🔒 | /products/{id}/reviews | `ReviewRequest` `{rating, comment}` | 201 Created `ReviewResponse` (409 if already reviewed) |
| PUT 🔒 | /reviews/{id} | `ReviewRequest` `{rating, comment}` | 200 OK `ReviewResponse` (own review only) |

Rules:
- Authorization:
  - `GET /api/products/{id}/reviews` is public (no auth token required).
  - `GET /api/reviews/mine`, `POST /api/products/{id}/reviews` and `PUT /api/reviews/{id}` require authentication (anonymous callers return 401).
- `GET /api/reviews/mine?productId={id}`:
  - Requires authentication (anonymous callers and invalid tokens return 401).
  - Returns 200 OK with `ReviewResponse` when caller has reviewed that product.
  - Returns 204 No Content when caller has not reviewed that product, or if product does not exist.
  - Returns 400 Bad Request if `productId` query parameter is missing or not a valid number.
- `ReviewRequest` validation:
  - `rating`: @NotNull, @Min(1), @Max(5) (returns 400 for 0, 6, or null).
  - `comment`: optional, @Size(max = 1000), trimmed on input; blank or whitespace-only becomes `null`.
- Query parameter validation for `GET /api/products/{id}/reviews`:
  - `page` must be >= 0 (returns 400 if page < 0).
  - `size` must be between 1 and 50 inclusive (returns 400 if size < 1 or size > 50).
  - Reviews are sorted newest first (`createdAt desc, id desc`).
- Existence & Access:
  - For `GET` and `POST` on `/api/products/{id}/reviews`: product must exist and be active (`active = true`); otherwise returns 404.
  - For `PUT /api/reviews/{id}`: only the original author of the review can edit. Unknown review ID and another user's review ID both return 404.
- Duplicate check:
  - A second review by the same user for the same product returns 409 Conflict with message `"You have already reviewed this product"`.
  - Database unique constraints also map to 409 Conflict with the same message, without altering product counters.
- Incremental rating maintenance:
  - Executed inside the same read-write `@Transactional` method using atomic native `@Modifying` queries on the `products` table (review is inserted/updated and flushed first):
  - On create: `avg_rating = ROUND((avg_rating * rating_count + :r) / (rating_count + 1), 2)`, `rating_count = rating_count + 1`.
  - On update: `avg_rating = ROUND((avg_rating * rating_count - :old + :new) / rating_count, 2)` (`rating_count` unchanged; skipped if `rating_count` is 0).
- N+1 prevention:
  - Listing a page of reviews executes at most 2 SQL statements (count query + page query eagerly joining `user` to fetch reviewer names).

## 8. Events 🔒
| Method | Path | Body | Response |
|---|---|---|---|
| POST 🔒 | /events | `TrackEventRequest` `{productId, type}` | 202 Accepted (empty body) |

Rules:
- Requires authentication (anonymous callers and invalid tokens return 401; guests are not tracked).
- `TrackEventRequest` validation:
  - `productId`: @NotNull, must exist and be active (otherwise 404).
  - `type`: @NotNull, must match `VIEW|WISHLIST|CART` (returns 400 with fieldErrors entry for "type").
  - `PURCHASE` is rejected with 400 (PURCHASE events are created only by the server when an order is placed).
- Event handling:
  - `VIEW`: 30-minute deduplication window per user and product. If the user already has a VIEW event for the same product created within the last 30 minutes, do nothing (no new event row and no counter change), returning 202. Otherwise, inserts the event and atomically increments `products.view_count` by 1.
  - `WISHLIST` and `CART`: insert the event row only; product counters are not modified.
  - Always returns 202 Accepted with an empty response body.

## 9. Recommendations
| Method | Path | Query / Path Params | Response |
|---|---|---|---|
| GET (public; personalized if token present) | /recommendations/home | – | HomeRecommendations |
| GET | /recommendations/trending | `limit` (default 12, range 1..50) | `[RecommendedProduct]` |
| GET | /recommendations/new-arrivals | `limit` (default 12, range 1..50) | `[RecommendedProduct]` |
| GET | /recommendations/similar/{productId} | `limit` (default 8, range 1..24) | `[RecommendedProduct]` |
| GET (ADMIN only) | /admin/recommendations/users/{userId} | – | ExplainResponse |

Rules:
- Authorization:
  - `/recommendations/**` endpoints are public; anonymous requests and requests with invalid/garbage tokens proceed without error.
  - `/admin/recommendations/users/{userId}`: ADMIN only via `@PreAuthorize("hasRole('ADMIN')")`. Anonymous returns 401, non-admin customer returns 403, and unknown userId returns 404.
- Candidate products: all recommendation lists select exclusively active in-stock products (`active = true AND stock > 0`). Inactive and out-of-stock products are excluded from every recommendation result.
- `GET /api/recommendations/home`:
  - Token handling: reads caller from `SecurityContext`. Valid token personalizes for user; absent, expired, or invalid token defaults to guest / cold start (`personalized: false`).
  - Cold start / guests: sections are exactly `TRENDING` ("Trending Now", 12 items) and `NEW_ARRIVALS` ("New Arrivals", 12 items).
  - Personalized:
    - Exclusions: products currently in cart (when `exclude-cart=true`) and products from non-cancelled orders created within the last `exclude-purchased-days` (default 30 days). Cancelled orders and orders older than 30 days are not excluded.
    - Candidate pool: union of top 300 popularityRaw candidates and all active in-stock products in the user's top 3 categories.
    - Sections (in order):
      1. `RECOMMENDED_FOR_YOU` ("Recommended for You"): top 12 candidates sorted by `finalScore desc, popularityScore desc, id asc` with two-pass diversity rule (first pass caps at max 4 items per category; second pass adds next best remaining candidates regardless of category cap to fill section size).
      2. `BECAUSE_YOU_VIEWED` ("Because you viewed {CategoryName}"): category of user's most recent VIEW or CART event; top 8 candidates by finalScore in that category, excluding the user's 5 most recently viewed distinct products; section omitted entirely if empty.
      3. `TRENDING` ("Trending Now", 12 items).
      4. `NEW_ARRIVALS` ("New Arrivals", 12 items).
    - In normal home response, `breakdown` is null and omitted from JSON.
- `GET /api/admin/recommendations/users/{userId}`:
  - Returns `ExplainResponse`: `{ personalized, sections, affinity: { categories: [{id, name, affinity}], brands: [{brand, affinity}] } }`.
  - Both `categories` and `brands` in `affinity` are ordered by `affinity` descending.
  - In explain response, every item in every section carries `breakdown` (`ScoreBreakdown`).
- `GET /api/recommendations/trending`:
  - `limit`: default 12, allowed 1..50 (otherwise 400; non-numeric values also 400).
  - Pre-limits to `candidate-limit` (default 300) candidates with highest `popularityRaw` (ties by `id` ascending).
  - Normalizes `popularityScore` against maximum `popularityRaw` among all active in-stock candidates.
  - Score: `trending.popularity * popularityScore + trending.rating * ratingScore`.
  - Sorted by `score` descending, then `purchaseCount` descending, then `id` ascending, taking `limit`.
  - Display score: `round(score * 100)`. Reason is always `"Trending right now"`.
- `GET /api/recommendations/new-arrivals`:
  - `limit`: default 12, allowed 1..50 (otherwise 400; non-numeric values also 400).
  - Newest first (`createdAt desc, avgRating desc, id asc`), taking `limit`.
  - Display score: `displayScore(recencyScore)`. Reason is always `"New arrival"`.
- `GET /api/recommendations/similar/{productId}`:
  - `limit`: default 8, allowed 1..24 (otherwise 400; non-numeric values also 400).
  - 404 if the target product does not exist or is inactive.
  - Candidates: active in-stock products in the same category OR with the same brand (case-insensitive), excluding the target product itself.
  - Score: `similar.category * [same category] + similar.brand * [same brand] + similar.price-band-share * [abs(price - target.price) <= target.price * similar.price-band, inclusive] + similar.rating * ratingScore`.
  - Sorted by `score` descending, then `ratingCount` descending, then `id` ascending, taking `limit`.
  - Reason: `"More from {Brand}"` when brand matches, otherwise `"Similar in {Category}"`.
- `RecommendedProduct`: all `ProductSummary` fields + `score` (int 0..100) + `reason` (String) + `breakdown` (`ScoreBreakdown`, nullable and omitted from JSON when null via `@JsonInclude(NON_NULL)`).

HomeRecommendations:
```json
{ "personalized": true,
  "sections": [
    { "key": "RECOMMENDED_FOR_YOU", "title": "Recommended for You", "items": [ RecommendedProduct ] },
    { "key": "BECAUSE_YOU_VIEWED", "title": "Because you viewed Shoes", "items": [ ... ] },
    { "key": "TRENDING", "title": "Trending Now", "items": [ ... ] },
    { "key": "NEW_ARRIVALS", "title": "New Arrivals", "items": [ ... ] } ] }
```
Guests / cold start: `personalized=false`, only TRENDING and NEW_ARRIVALS.

## 10. Admin Stats 🛡
| GET | /admin/stats | – | AdminStats |

AdminStats:
```json
{
  "totalUsers": 11,
  "totalOrders": 0,
  "totalRevenue": 0.00,
  "lowStockThreshold": 5,
  "lowStockCount": 14,
  "ordersByStatus": { "PLACED": 0, "SHIPPED": 0, "DELIVERED": 0, "CANCELLED": 0 },
  "topProducts": [ { "productId": 1, "name": "...", "imageUrl": "...", "purchaseCount": 0 } ],
  "lowStockProducts": [ { "productId": 2, "name": "...", "stock": 2 } ],
  "salesLast7Days": [ { "date": "2026-11-12", "orderCount": 0, "revenue": 0.00 } ]
}
```
Rules:
- ADMIN only via `@PreAuthorize("hasRole('ADMIN')")`; anonymous returns 401, non-admin returns 403.
- `totalRevenue`: sum of `total_amount` for non-CANCELLED orders, scale 2, 0.00 when none.
- `lowStockThreshold`: integer from property `shopsmart.admin.low-stock-threshold` (default 5).
- `lowStockCount`: ACTIVE products with `stock <= threshold` (includes stock 0).
- `ordersByStatus`: map containing all four statuses (`PLACED`, `SHIPPED`, `DELIVERED`, `CANCELLED`), 0 when none.
- `topProducts`: top 5 ACTIVE products by `purchase_count desc, id asc` (`productId`, `name`, `imageUrl`, `purchaseCount`).
- `lowStockProducts`: up to 10 ACTIVE products with `stock <= threshold` ordered by `stock asc, id asc` (`productId`, `name`, `stock`).
- `salesLast7Days`: exactly 7 entries, oldest first, for last 7 calendar days in UTC including today (`date` in `yyyy-MM-dd`, `orderCount`, `revenue` for non-cancelled orders, zero-filled for empty days).
- All queries aggregate only (at most 8 SQL statements per call).

## 11. Swagger
Expose OpenAPI UI at `/swagger-ui.html` (springdoc-openapi) in dev profile.
