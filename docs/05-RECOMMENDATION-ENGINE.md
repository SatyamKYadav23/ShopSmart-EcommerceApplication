# 05 — Recommendation Engine (Score-Based, No ML)

## 1. Idea
Every user action is a signal. Signals build a per-user **affinity** for categories and brands (recent actions count more). Each candidate product receives a **final score** that blends affinity, popularity, rating and recency. Highest scores are shown, with a diversity rule and a human-readable reason.

## 2. Event Weights
| Event | Weight |
|---|---|
| VIEW | 1 |
| WISHLIST | 3 |
| CART | 4 |
| PURCHASE | 6 |

## 3. Time Decay
`decayedWeight = weight * 0.5 ^ (daysAgo / HALF_LIFE_DAYS)` with `HALF_LIFE_DAYS = 14`.
Only events from the last `LOOKBACK_DAYS = 60` are read.

## 4. Affinity (computed per user)
```
rawCategory[c] = sum(decayedWeight of events on products in category c)
rawBrand[b]    = sum(decayedWeight of events on products of brand b)
categoryAffinity[c] = rawCategory[c] / max(rawCategory)     // 0..1
brandAffinity[b]    = rawBrand[b]    / max(rawBrand)        // 0..1
```
If the user has no events in the window -> **cold start**.

## 5. Component Scores for a Candidate Product p (all 0..1)
```
categoryScore   = categoryAffinity[p.category]            (0 if none)
brandScore      = brandAffinity[p.brand]                  (0 if none)
popularityRaw   = 5 * purchase_count + 1 * view_count
popularityScore = ln(1 + popularityRaw) / ln(1 + maxPopularityRaw)   // max over candidates
ratingScore     = bayesianAvg / 5
   bayesianAvg  = (avg_rating * rating_count + GLOBAL_MEAN * M) / (rating_count + M)
   GLOBAL_MEAN = 3.5, M = 5
recencyScore    = 0.5 ^ (ageInDays / 30)                  // new products get a small boost
```

## 6. Final Score
```
finalScore = 0.40*categoryScore + 0.15*brandScore + 0.20*popularityScore
           + 0.15*ratingScore   + 0.10*recencyScore
displayScore = round(finalScore * 100)
```
All weights are configurable (see section 11).

## 7. Candidate Selection & Filters
- Candidates: active products with `stock > 0`.
- Exclude products the user **purchased in non-cancelled orders created in the last 30 days** (`exclude-purchased-days`). Products from CANCELLED orders or orders older than 30 days are NOT excluded.
- Exclude products currently in the user's cart (when `exclude-cart=true`).
- Candidate pool: UNION of the top 300 products by popularityRaw (`candidate-limit`) and every active in-stock product in the user's top 3 categories (`AffinityBuilder.topCategories`).
- `popularityScore` is normalized by the maximum `popularityRaw` among these candidates.

## 8. Two-Pass Diversity Rule
After sorting candidates by `finalScore` desc, then `popularityScore` desc, then `id` asc:
- **First pass**: greedily take candidates while enforcing a cap of **max 4 items per category** (`max-per-category`) until reaching the section size (12 items).
- **Second pass**: if fewer than the section size were selected, fill the remaining slots from the next best remaining candidates regardless of category cap.
- Note: sections may overlap (a product in RECOMMENDED_FOR_YOU may also appear in BECAUSE_YOU_VIEWED, TRENDING, or NEW_ARRIVALS).

## 9. Sections & Public Endpoints
| Section / Endpoint | Logic | Default Limit | Allowed Limit | Reason |
|---|---|---|---|---|
| RECOMMENDED_FOR_YOU | Top 12 by `finalScore` with two-pass diversity rule (personalized users only) | 12 | 1..50 | Reason from section 10 |
| BECAUSE_YOU_VIEWED | Category of user's most recent VIEW or CART event; top 8 by `finalScore` in that category excluding the user's 5 most recently viewed distinct products; omitted if empty | 8 | 1..24 | Reason from section 10 |
| TRENDING (`/api/recommendations/trending`) | Top 12 by `popularityScore*0.6 + ratingScore*0.4` among top 300 active in-stock candidates | 12 | 1..50 | "Trending right now" |
| NEW_ARRIVALS (`/api/recommendations/new-arrivals`) | Top 12 newest active in-stock products (`createdAt desc, avgRating desc, id asc`) | 12 | 1..50 | "New arrival" |
| SIMILAR (`/api/recommendations/similar/{productId}`) | Candidates in same category OR same brand (case-insensitive) excluding the product itself; score = category (+0.5), brand (+0.2), price within ±30% (+0.2), rating (+0.1) | 8 | 1..24 | "More from {Brand}" if brand matches, else "Similar in {Category}" |
| EXPLAIN (`/api/admin/recommendations/users/{userId}`) | ADMIN only: returns ExplainResponse with personalized sections, affinity breakdown, and component score breakdown on every item | – | – | Exact same scoring formula |

## 10. Reason Strings (pick the first that applies)
1. `categoryScore >= 0.6` -> "Popular in {Category} — you browse this often"
2. `brandScore >= 0.6` -> "More from {Brand}"
3. `popularityScore >= 0.7` -> "Trending right now"
4. `ratingScore >= 0.8` -> "Highly rated by shoppers"
5. `recencyScore >= 0.7` -> "New arrival"
6. default -> "Picked for you"

## 11. Configuration (application.yml)
```yaml
shopsmart:
  recommendation:
    half-life-days: 14
    lookback-days: 60
    event-weights: { view: 1, wishlist: 3, cart: 4, purchase: 6 }
    weights: { category: 0.40, brand: 0.15, popularity: 0.20, rating: 0.15, recency: 0.10 }
    bayes: { global-mean: 3.5, min-votes: 5 }
    popularity-purchase-factor: 5
    recency-half-life-days: 30
    trending: { popularity: 0.6, rating: 0.4 }
    similar: { category: 0.5, brand: 0.2, price-band-share: 0.2, price-band: 0.30, rating: 0.1 }
    candidate-limit: 300
    max-per-category: 4
    home-section-size: 12
    because-viewed-size: 8
    similar-size: 8
    exclude-purchased-days: 30
    exclude-cart: true
    cache-enabled: true
    cache-ttl-seconds: 120
    global-cache-ttl-seconds: 300
```

Validation constraints:
- The 5 weights (`category`, `brand`, `popularity`, `rating`, `recency`) must sum to 1.0 (tolerance 0.001).
- The 2 trending weights (`popularity`, `rating`) must sum to 1.0 (tolerance 0.001).
- No weight or event weight may be negative.
- Half-life and lookback days must be > 0.
- `max-per-category` and all section sizes must be >= 1.

## 12. Caching & Eviction
- Cache manager: Caffeine via `@EnableCaching` in `CacheConfig`. When `shopsmart.recommendation.cache-enabled=false`, a `NoOpCacheManager` is configured so no caching occurs.
- Caches:
  - `homeRecs`: maximum size 10,000, `expireAfterWrite` = `cache-ttl-seconds` (default 120s). Caches `HomeRecommendations` for logged-in users keyed by `userId`.
  - `globalRecs`: maximum size 500, `expireAfterWrite` = `global-cache-ttl-seconds` (default 300s). Caches:
    - Guest home result: key `'guestHome'`
    - Trending products: key `'trending:' + limit`
    - New arrivals: key `'newArrivals:' + limit`
    - Similar products: key `'similar:' + productId + ':' + limit`
- Admin explain endpoint (`GET /api/admin/recommendations/users/{userId}`) is NEVER cached and never fills the cache.
- User isolation: cached recommendations for one user are never served to another user.
- Eviction triggers (`RecommendationCacheEvictor`):
| Trigger Method | Operation | Eviction Action |
|---|---|---|
| `EventService.track` | Non-deduplicated VIEW, WISHLIST, or CART event inserted | `evictUser(userId)` |
| `CartService.addItem` | Item added or quantity incremented | `evictUser(userId)` |
| `CartService.updateItem` | Item quantity updated | `evictUser(userId)` |
| `CartService.deleteItem` | Item removed from cart | `evictUser(userId)` |
| `CartService.clearCart` | User cart cleared | `evictUser(userId)` |
| `OrderService.placeOrder` | Order placed | `evictUser(userId)` |
| `OrderService.cancelOrder` / `executeCancellation` | Customer cancel or admin cancel to CANCELLED | `evictUser(order.getUserId())` |
| `ProductService.createProduct` | Product created | `evictAllHome()` & `evictGlobal()` |
| `ProductService.updateProduct` | Product details / stock / price updated | `evictAllHome()` & `evictGlobal()` |
| `ProductService.deleteProduct` | Product soft-deleted (deactivated) | `evictAllHome()` & `evictGlobal()` |
- **afterCommit Rule**:
  `RecommendationCacheEvictor` checks `TransactionSynchronizationManager.isActualTransactionActive()`. When a transaction is active, eviction is deferred to the `afterCommit` callback of a `TransactionSynchronization`. If a transaction rolls back (e.g. 409 conflict during placeOrder), no cache eviction occurs. When called outside an active transaction, eviction executes immediately.

## 13. Cold Start
- Guest or user with zero events: `personalized=false` -> TRENDING + NEW_ARRIVALS only.
- User with few events (<3): still personalized, but popularity/rating dominate naturally since affinity is small.

## 14. Required Unit Tests
1. Decay: an event from 14 days ago weighs half of today's.
2. Affinity normalization: top category equals 1.0.
3. Purchased-recently products are excluded.
4. Diversity rule: never more than 4 per category in 12.
5. Cold start returns `personalized=false`.
6. Changing weights in config changes order (use test properties).
7. After viewing 5 products of Category X, X products rank above unrelated equal-popularity products.
8. Bayesian rating: a 5.0 item with 1 vote ranks below a 4.6 item with 200 votes.

## 15. Demo Script (to verify the feature visually)
1. Log in as a fresh user -> home shows Trending + New Arrivals only.
2. View 5 different Footwear products, add one to cart.
3. Reload home -> "Recommended for You" appears, Footwear dominates, "Because you viewed Footwear" section appears.
4. Purchase one footwear product -> it disappears from recommendations.
