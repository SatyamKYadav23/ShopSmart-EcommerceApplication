package com.shopsmart.order;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {

    @EntityGraph(attributePaths = {"items", "items.product"})
    Optional<Order> findByIdAndUserId(Long id, Long userId);

    @EntityGraph(attributePaths = {"items", "items.product"})
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdWithItems(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Long id);

    Page<Order> findByUserId(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"user"})
    Page<Order> findByStatus(OrderStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"user"})
    @Query("SELECT o FROM Order o")
    Page<Order> findAllWithUser(Pageable pageable);

    @Query("SELECT o.status, COUNT(o), COALESCE(SUM(o.totalAmount), 0) FROM Order o GROUP BY o.status")
    List<Object[]> aggregateOrderStatusStats();

    @Query(value = "SELECT to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_str, " +
                   "COUNT(o.id) AS order_count, " +
                   "COALESCE(SUM(o.total_amount), 0.00) AS total_revenue " +
                   "FROM orders o " +
                   "WHERE o.status != 'CANCELLED' " +
                   "AND o.created_at >= CAST(:startInstant AS timestamptz) " +
                   "AND o.created_at < CAST(:endInstant AS timestamptz) " +
                   "GROUP BY to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')",
           nativeQuery = true)
    List<Object[]> aggregateSalesLast7Days(@Param("startInstant") Instant startInstant, @Param("endInstant") Instant endInstant);
}
