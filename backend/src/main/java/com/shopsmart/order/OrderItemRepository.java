package com.shopsmart.order;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@Repository
public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    List<OrderItem> findByOrderId(Long orderId);

    @Query("SELECT i.order.id, SUM(i.quantity) FROM OrderItem i WHERE i.order.id IN :orderIds GROUP BY i.order.id")
    List<Object[]> countItemsByOrderIds(@Param("orderIds") List<Long> orderIds);

    @Query("SELECT DISTINCT i.product.id FROM OrderItem i " +
           "WHERE i.order.userId = :userId AND i.order.status != :cancelledStatus AND i.order.createdAt >= :cutoff")
    Set<Long> findPurchasedProductIds(@Param("userId") Long userId,
                                      @Param("cancelledStatus") OrderStatus cancelledStatus,
                                      @Param("cutoff") Instant cutoff);
}
