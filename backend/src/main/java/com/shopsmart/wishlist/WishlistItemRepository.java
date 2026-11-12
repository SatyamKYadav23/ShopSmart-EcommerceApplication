package com.shopsmart.wishlist;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Repository
public interface WishlistItemRepository extends JpaRepository<WishlistItem, Long> {

    @EntityGraph(attributePaths = {"product", "product.category"})
    List<WishlistItem> findByUserIdOrderByAddedAtDescIdDesc(Long userId);

    @EntityGraph(attributePaths = {"product", "product.category"})
    Optional<WishlistItem> findByUserIdAndProductId(Long userId, Long productId);

    @Transactional
    @Modifying
    @Query(value = "INSERT INTO wishlist_items (user_id, product_id, added_at) VALUES (:userId, :productId, now()) ON CONFLICT (user_id, product_id) DO NOTHING", nativeQuery = true)
    int insertIgnoreConflict(@Param("userId") Long userId, @Param("productId") Long productId);

    @Transactional
    @Modifying
    @Query("DELETE FROM WishlistItem w WHERE w.userId = :userId AND w.product.id = :productId")
    void deleteByUserIdAndProductId(@Param("userId") Long userId, @Param("productId") Long productId);

    @Transactional
    @Modifying
    @Query("DELETE FROM WishlistItem w WHERE w.userId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
