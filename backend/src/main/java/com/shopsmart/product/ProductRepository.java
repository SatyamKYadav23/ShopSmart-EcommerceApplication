package com.shopsmart.product;

import com.shopsmart.admin.dto.LowStockProductSummary;
import com.shopsmart.admin.dto.TopProductSummary;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

    @Override
    @EntityGraph(attributePaths = {"category"})
    Page<Product> findAll(@Nullable Specification<Product> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"category"})
    Optional<Product> findById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Product p SET p.viewCount = p.viewCount + 1 WHERE p.id = :id")
    int incrementViewCount(@Param("id") Long id);

    boolean existsByIdAndActiveTrue(Long id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE products SET avg_rating = ROUND((avg_rating * rating_count + :r) / (rating_count + 1), 2), rating_count = rating_count + 1 WHERE id = :id", nativeQuery = true)
    int updateRatingOnCreate(@Param("id") Long id, @Param("r") java.math.BigDecimal r);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE products SET avg_rating = ROUND((avg_rating * rating_count - :old + :new) / rating_count, 2) WHERE id = :id AND rating_count > 0", nativeQuery = true)
    int updateRatingOnUpdate(@Param("id") Long id, @Param("old") java.math.BigDecimal oldRating, @Param("new") java.math.BigDecimal newRating);

    @Query("SELECT p.brand FROM Product p WHERE p.active = true AND p.brand IS NOT NULL AND TRIM(p.brand) != '' GROUP BY p.brand ORDER BY LOWER(p.brand) ASC")
    List<String> findDistinctBrands();

    @Query("SELECT p.brand FROM Product p WHERE p.active = true AND p.category.id = :categoryId AND p.brand IS NOT NULL AND TRIM(p.brand) != '' GROUP BY p.brand ORDER BY LOWER(p.brand) ASC")
    List<String> findDistinctBrandsByCategoryId(@Param("categoryId") Long categoryId);

    long countByCategoryId(Long categoryId);

    @Query("SELECT COALESCE(MAX(:factor * p.purchaseCount + p.viewCount), 0L) FROM Product p WHERE p.active = true AND p.stock > 0")
    long findMaxPopularityRaw(@Param("factor") long factor);

    @EntityGraph(attributePaths = {"category"})
    @Query("SELECT p FROM Product p WHERE p.active = true AND p.stock > 0 ORDER BY (:factor * p.purchaseCount + p.viewCount) DESC, p.id ASC")
    List<Product> findTrendingCandidates(@Param("factor") long factor, Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    @Query("SELECT p FROM Product p WHERE p.active = true AND p.stock > 0 ORDER BY p.createdAt DESC, p.avgRating DESC, p.id ASC")
    List<Product> findNewArrivals(Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    @Query("SELECT p FROM Product p WHERE p.active = true AND p.stock > 0 AND p.id != :targetId " +
           "AND (p.category.id = :categoryId OR (p.brand IS NOT NULL AND TRIM(p.brand) != '' AND LOWER(TRIM(p.brand)) = LOWER(TRIM(:brand))))")
    List<Product> findSimilarCandidates(@Param("targetId") Long targetId,
                                        @Param("categoryId") Long categoryId,
                                        @Param("brand") String brand);

    @EntityGraph(attributePaths = {"category"})
    @Query("SELECT p FROM Product p WHERE p.active = true AND p.stock > 0 AND p.category.id IN :categoryIds")
    List<Product> findCandidatesInCategories(@Param("categoryIds") Collection<Long> categoryIds);

    List<Product> findByCategoryId(Long categoryId);

    @Query("SELECT COUNT(p) FROM Product p WHERE p.active = true AND p.stock <= :threshold")
    long countLowStockProducts(@Param("threshold") int threshold);

    @Query("SELECT new com.shopsmart.admin.dto.TopProductSummary(p.id, p.name, p.imageUrl, p.purchaseCount) " +
           "FROM Product p WHERE p.active = true ORDER BY p.purchaseCount DESC, p.id ASC")
    List<TopProductSummary> findTopProducts(Pageable pageable);

    @Query("SELECT new com.shopsmart.admin.dto.LowStockProductSummary(p.id, p.name, p.stock) " +
           "FROM Product p WHERE p.active = true AND p.stock <= :threshold ORDER BY p.stock ASC, p.id ASC")
    List<LowStockProductSummary> findLowStockProducts(@Param("threshold") int threshold, Pageable pageable);
}
