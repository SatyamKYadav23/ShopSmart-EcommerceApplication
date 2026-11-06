package com.shopsmart;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class SchemaMigrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    @DisplayName("Verify public schema contains all 9 required tables")
    void allNineTablesExistInPublicSchema() {
        List<String> expectedTables = List.of(
            "users",
            "categories",
            "products",
            "cart_items",
            "wishlist_items",
            "orders",
            "order_items",
            "reviews",
            "user_events"
        );

        List<String> actualTables = jdbcTemplate.queryForList(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
            String.class
        );

        assertThat(actualTables).containsAll(expectedTables);
    }

    @Test
    @DisplayName("Verify flyway_schema_history has exactly 2 successful rows for V1 and V2")
    void flywaySchemaHistoryHasTwoSuccessfulMigrations() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
            "SELECT version, description, success FROM flyway_schema_history WHERE success = true ORDER BY installed_rank"
        );

        assertThat(rows).hasSize(2);
        assertThat(rows.get(0).get("version")).isEqualTo("1");
        assertThat(rows.get(0).get("description")).isEqualTo("init schema");
        assertThat(rows.get(1).get("version")).isEqualTo("2");
        assertThat(rows.get(1).get("description")).isEqualTo("indexes");
    }

    @Test
    @DisplayName("Verify CHECK constraint on products.price and UNIQUE constraint on cart_items (user_id, product_id)")
    void constraintsExistOnProductsAndCartItems() {
        // Products check constraint on price
        List<String> productCheckConstraints = jdbcTemplate.queryForList(
            "SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c " +
            "JOIN pg_class t ON c.conrelid = t.oid " +
            "WHERE t.relname = 'products' AND c.contype = 'c'",
            String.class
        );

        assertThat(productCheckConstraints)
            .anyMatch(def -> def.toLowerCase().contains("price >= 0") || def.toLowerCase().contains("price >="));

        // Cart items unique constraint on (user_id, product_id)
        List<String> cartUniqueConstraints = jdbcTemplate.queryForList(
            "SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c " +
            "JOIN pg_class t ON c.conrelid = t.oid " +
            "WHERE t.relname = 'cart_items' AND c.contype = 'u'",
            String.class
        );

        assertThat(cartUniqueConstraints)
            .anyMatch(def -> def.contains("user_id") && def.contains("product_id"));
    }

    @Test
    @DisplayName("Verify idx_events_user_time index exists on user_events table")
    void eventUserTimeIndexExists() {
        List<String> indexes = jdbcTemplate.queryForList(
            "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'user_events'",
            String.class
        );

        assertThat(indexes).contains("idx_events_user_time");
    }
}

