package com.shopsmart.event;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface UserEventRepository extends JpaRepository<UserEvent, Long> {
    List<UserEvent> findByUserId(Long userId);
    List<UserEvent> findByUserIdAndEventType(Long userId, EventType eventType);

    @Query("SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END FROM UserEvent e " +
           "WHERE e.userId = :userId AND e.product.id = :productId AND e.eventType = :eventType AND e.createdAt >= :cutoff")
    boolean existsRecentEvent(@Param("userId") Long userId,
                              @Param("productId") Long productId,
                              @Param("eventType") EventType eventType,
                              @Param("cutoff") Instant cutoff);

    @Query("SELECT new com.shopsmart.recommendation.AffinityEvent(e.eventType, e.createdAt, p.id, c.id, p.brand, c.name) " +
           "FROM UserEvent e JOIN e.product p JOIN p.category c " +
           "WHERE e.userId = :userId AND e.createdAt >= :cutoff " +
           "ORDER BY e.createdAt DESC")
    List<com.shopsmart.recommendation.AffinityEvent> findAffinityEvents(@Param("userId") Long userId,
                                                                       @Param("cutoff") Instant cutoff);
}
