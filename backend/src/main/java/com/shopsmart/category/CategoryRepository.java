package com.shopsmart.category;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Long> {

    boolean existsByNameIgnoreCase(String name);

    boolean existsBySlug(String slug);

    Optional<Category> findByNameIgnoreCase(String name);

    Optional<Category> findBySlug(String slug);

    List<Category> findAllByOrderByNameAsc();

    @Query(value = "SELECT c.id AS id, c.name AS name, c.slug AS slug, COUNT(p.id) AS productCount " +
                   "FROM categories c " +
                   "LEFT JOIN products p ON p.category_id = c.id AND p.active = true " +
                   "GROUP BY c.id, c.name, c.slug " +
                   "ORDER BY c.name ASC", nativeQuery = true)
    List<CategorySummaryProjection> findAllWithProductCount();

    @Query(value = "SELECT COUNT(*) FROM products WHERE category_id = :categoryId", nativeQuery = true)
    long countAllProductsByCategoryId(@Param("categoryId") Long categoryId);

    @Query(value = "SELECT COUNT(*) FROM products WHERE category_id = :categoryId AND active = true", nativeQuery = true)
    long countActiveProductsByCategoryId(@Param("categoryId") Long categoryId);
}
