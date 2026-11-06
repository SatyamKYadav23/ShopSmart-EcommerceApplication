CREATE INDEX idx_products_category   ON products(category_id);
CREATE INDEX idx_products_brand      ON products(brand);
CREATE INDEX idx_products_created    ON products(created_at DESC);
CREATE INDEX idx_products_popularity ON products(purchase_count DESC, view_count DESC);
CREATE INDEX idx_products_name_lower ON products(lower(name));
CREATE INDEX idx_events_user_time    ON user_events(user_id, created_at DESC);
CREATE INDEX idx_events_product      ON user_events(product_id);
CREATE INDEX idx_orders_user         ON orders(user_id, created_at DESC);
CREATE INDEX idx_reviews_product     ON reviews(product_id);

