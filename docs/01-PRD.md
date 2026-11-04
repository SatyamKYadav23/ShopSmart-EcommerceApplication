# 01 — Product Requirements Document (PRD)

## 1. Vision
ShopSmart helps shoppers find products they are likely to love, immediately, on the home page, using a clear score-based recommendation engine.

## 2. Users & Roles
| Role | Description |
|---|---|
| Guest | Browses products, sees trending/new items, cannot buy |
| Customer | Registered user: cart, wishlist, orders, reviews, personalized home page |
| Admin | Manages products, categories, orders, views dashboard stats |

## 3. Functional Requirements

### 3.1 Authentication
- Register (name, email, password), login, logout, "me" endpoint.
- JWT bearer auth, token expiry 24h. Passwords BCrypt.
- Roles: `CUSTOMER`, `ADMIN`.

### 3.2 Catalog
- Categories (flat list is enough), products with brand, price, stock, image, description.
- List with pagination, search (name/brand), filter (category, brand, price range, min rating), sort (price, rating, newest, popularity).
- Product detail page with reviews and "similar products".

### 3.3 Cart & Wishlist
- Add/update/remove cart items (quantity validated against stock). Cart persisted in DB per user.
- Wishlist toggle.

### 3.4 Checkout & Orders
- Place order from cart (mock payment: "Cash on Delivery" / "Dummy Card"). Stock decrements in a transaction.
- Order statuses: `PLACED, SHIPPED, DELIVERED, CANCELLED`.
- Order history and order detail for customers; status updates for admin.

### 3.5 Reviews
- Customer can review a product once (rating 1–5 + comment). Product `avg_rating` and `rating_count` update.

### 3.6 Behaviour Tracking
- Record events: `VIEW`, `WISHLIST`, `CART`, `PURCHASE` per user/product.
- Product counters (`view_count`, `purchase_count`) updated.

### 3.7 Recommendations (core feature)
- Home page shows: **Recommended for You**, **Trending Now**, **Because You Viewed {Category}**, **New Arrivals**.
- Product page shows **Similar Products**.
- Logged-out users and new users (cold start) see Trending + New Arrivals.
- Each recommended item carries a short human-readable reason (e.g. "Popular in Shoes").
- Full algorithm in `05-RECOMMENDATION-ENGINE.md`.

### 3.8 Admin
- CRUD products and categories, view/update orders, dashboard cards (total orders, revenue, users, top products).

## 4. Non-Functional Requirements
- Recommendation API p95 < 300 ms with 5k products and 100k events (cached).
- Responsive UI (mobile, tablet, desktop). Lighthouse accessibility >= 90.
- Secure: validated input, no secrets in repo, CORS limited to frontend origin.
- Deployable via Docker; configuration via env vars.

## 5. Out of Scope (v1)
Real payment gateway, email/SMS, multi-vendor, ML models, image upload to cloud (use image URLs), i18n.

## 6. Success Criteria
- A new user can register, browse, add to cart, order, and the home page visibly changes after interacting with products in a category.
- All test checklists pass; app is live on public URLs.
