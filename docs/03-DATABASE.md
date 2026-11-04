# 03 — Database Design (PostgreSQL 16)

All changes go through Flyway migrations. Suggested migration files:
`V1__init_schema.sql`, `V2__indexes.sql`, `V3__seed_categories_products.sql` (dev profile only or separate seeder).

## 1. ER Summary
```
users 1─* cart_items *─1 products *─1 categories
users 1─* wishlist_items *─1 products
users 1─* orders 1─* order_items *─1 products
users 1─* reviews *─1 products
users 1─* user_events *─1 products
```

## 2. Schema (V1__init_schema.sql)
```sql
CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'CUSTOMER',   -- CUSTOMER | ADMIN
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  VARCHAR(80) NOT NULL UNIQUE,
  slug  VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE products (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           VARCHAR(200) NOT NULL,
  description    TEXT,
  price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  brand          VARCHAR(80),
  category_id    BIGINT NOT NULL REFERENCES categories(id),
  stock          INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url      VARCHAR(500),
  avg_rating     NUMERIC(3,2) NOT NULL DEFAULT 0,
  rating_count   INT NOT NULL DEFAULT 0,
  view_count     BIGINT NOT NULL DEFAULT 0,
  purchase_count BIGINT NOT NULL DEFAULT 0,
  active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cart_items (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  quantity   INT NOT NULL CHECK (quantity > 0),
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE wishlist_items (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE orders (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id          BIGINT NOT NULL REFERENCES users(id),
  status           VARCHAR(20) NOT NULL DEFAULT 'PLACED', -- PLACED|SHIPPED|DELIVERED|CANCELLED
  total_amount     NUMERIC(12,2) NOT NULL,
  payment_method   VARCHAR(30) NOT NULL,                  -- COD | DUMMY_CARD
  shipping_name    VARCHAR(100) NOT NULL,
  shipping_phone   VARCHAR(20)  NOT NULL,
  shipping_address VARCHAR(400) NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id   BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  quantity   INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL        -- price snapshot at purchase
);

CREATE TABLE reviews (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    VARCHAR(1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE user_events (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  event_type VARCHAR(20) NOT NULL,         -- VIEW | WISHLIST | CART | PURCHASE
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 3. Indexes (V2__indexes.sql)
```sql
CREATE INDEX idx_products_category   ON products(category_id);
CREATE INDEX idx_products_brand      ON products(brand);
CREATE INDEX idx_products_created    ON products(created_at DESC);
CREATE INDEX idx_products_popularity ON products(purchase_count DESC, view_count DESC);
CREATE INDEX idx_products_name_lower ON products(lower(name));
CREATE INDEX idx_events_user_time    ON user_events(user_id, created_at DESC);
CREATE INDEX idx_events_product      ON user_events(product_id);
CREATE INDEX idx_orders_user         ON orders(user_id, created_at DESC);
CREATE INDEX idx_reviews_product     ON reviews(product_id);
```

## 4. Seed Data Rules (V3 or dev-only seeder)
- 1 admin: `admin@shopsmart.com` / `Admin@123` (BCrypt hash; dev only, document change-on-deploy).
- 1 demo customer: `demo@shopsmart.com` / `Demo@123`.
- 8 categories: Electronics, Mobiles, Fashion, Footwear, Home & Kitchen, Books, Beauty, Sports.
- 8–10 brands per spread; **~120 products** (15 per category) with realistic names, prices in INR, stock 10–200, placeholder images (e.g. `https://picsum.photos/seed/{id}/600/600`), randomized `view_count` (0–500), `purchase_count` (0–80), `avg_rating` (3.0–4.9), `rating_count`, and `created_at` spread over the last 90 days.
- ~20 sample reviews.

## 5. Notes
- `avg_rating` / `rating_count` recomputed when a review is created or updated.
- `purchase_count` incremented in the same transaction as order placement.
- `view_count` incremented on each VIEW event.
- Old events (>180 days) may be pruned by a scheduled job (optional).
