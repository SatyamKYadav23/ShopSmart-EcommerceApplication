package com.shopsmart.product;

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

    @Query("SELECT p.brand FROM Product p WHERE p.active = true AND p.brand IS NOT NULL AND TRIM(p.brand) != '' GROUP BY p.brand ORDER BY LOWER(p.brand) ASC")
    List<String> findDistinctBrands();

    @Query("SELECT p.brand FROM Product p WHERE p.active = true AND p.category.id = :categoryId AND p.brand IS NOT NULL AND TRIM(p.brand) != '' GROUP BY p.brand ORDER BY LOWER(p.brand) ASC")
    List<String> findDistinctBrandsByCategoryId(@Param("categoryId") Long categoryId);

    long countByCategoryId(Long categoryId);

    List<Product> findByCategoryId(Long categoryId);
}
