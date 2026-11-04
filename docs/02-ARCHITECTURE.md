# 02 — Architecture

## 1. High-Level
```
Browser (React SPA)
   │  HTTPS, JSON, Bearer JWT
   ▼
Spring Boot API  ──(JPA/Flyway)──►  PostgreSQL
   │
   ├─ Security filter (JWT)
   ├─ Controllers → Services → Repositories
   ├─ RecommendationService (scoring, Caffeine cache)
   └─ Scheduled jobs (counter reconciliation)
```

## 2. Backend Package Structure
```
com.shopsmart
├── config          CORS, security, cache, OpenAPI, properties binding
├── security        JwtService, JwtAuthFilter, UserDetailsServiceImpl
├── common          ApiError, exceptions, GlobalExceptionHandler, PageResponse
├── auth            AuthController, AuthService, DTOs
├── user            User entity, repository, Role enum
├── category        Category entity/repo/service/controller
├── product         Product entity/repo/service/controller, ProductSpecs (filters)
├── cart            CartItem, CartService, CartController
├── wishlist        WishlistItem, service, controller
├── order           Order, OrderItem, OrderService, controllers (customer + admin)
├── review          Review, service, controller
├── event           UserEvent, EventType enum, EventService, controller
├── recommendation  ScoringProperties, AffinityService, RecommendationService, controller, DTOs
└── admin           AdminStatsController
```

## 3. Frontend Structure
```
src/
├── api/            client.js (axios), auth.js, products.js, cart.js, orders.js, recs.js ...
├── components/     ui/ (Button, Input, Badge, Skeleton, Toast, Modal), ProductCard, ProductRow, Navbar, Footer, RatingStars ...
├── context/        AuthContext, CartContext
├── hooks/          useAuth, useCart, useTrackEvent, useDebounce
├── pages/          Home, ProductList, ProductDetail, Cart, Checkout, Orders, OrderDetail, Wishlist, Login, Register, Profile, admin/*
├── utils/          format.js (currency/date), constants.js
└── App.jsx, main.jsx, routes.jsx
```

## 4. Conventions
- REST, JSON, camelCase fields, plural nouns, base path `/api`.
- Pagination: `?page=0&size=12&sort=field,dir` (zero-based). Response uses `PageResponse<T>`.
- Dates ISO-8601 UTC. IDs are `BIGINT` (identity).
- Errors: single standard error body (see API spec).
- Auth: `Authorization: Bearer <token>`. Public: `/api/auth/**`, `GET /api/products/**`, `GET /api/categories`, `GET /api/recommendations/trending`, `GET /api/recommendations/new-arrivals`.
- Profiles: `dev` (local Docker DB, seed data enabled), `prod` (env-driven).
- Logging: SLF4J; never log passwords/tokens.

## 5. Configuration (application.yml keys)
```
shopsmart.jwt.secret / expiration-ms
shopsmart.cors.allowed-origins
shopsmart.recommendation.* (weights, half-life, limits; see doc 05)
spring.datasource.* from env
```

## 6. Key Technical Decisions
| Decision | Reason |
|---|---|
| Flyway + `ddl-auto=validate` | Reproducible schema, safe deploys |
| Compute affinity on request from recent events, cached | Simple, no extra tables, fast enough |
| Counters on product row | Cheap popularity reads |
| DTO records | Stable API, no lazy-loading leaks |
| Single Axios client | Central auth/error handling |
