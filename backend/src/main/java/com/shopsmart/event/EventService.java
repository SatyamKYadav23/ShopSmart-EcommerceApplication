package com.shopsmart.event;

import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.recommendation.RecommendationCacheEvictor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class EventService {

    private final UserEventRepository userEventRepository;
    private final ProductRepository productRepository;
    private final RecommendationCacheEvictor cacheEvictor;

    @Transactional
    public void track(Long userId, TrackEventRequest request) {
        Product product = productRepository.findById(request.productId())
                .filter(Product::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + request.productId()));

        EventType eventType = EventType.valueOf(request.type());

        if (eventType == EventType.VIEW) {
            Instant cutoff = Instant.now().minus(30, ChronoUnit.MINUTES);
            boolean alreadyViewed = userEventRepository.existsRecentEvent(
                    userId,
                    product.getId(),
                    EventType.VIEW,
                    cutoff
            );

            if (alreadyViewed) {
                log.debug("VIEW event for user {} and product {} deduped (within 30m window)", userId, product.getId());
                return;
            }

            UserEvent event = UserEvent.builder()
                    .userId(userId)
                    .product(product)
                    .eventType(EventType.VIEW)
                    .createdAt(Instant.now())
                    .build();
            userEventRepository.save(event);
            productRepository.incrementViewCount(product.getId());
        } else {
            UserEvent event = UserEvent.builder()
                    .userId(userId)
                    .product(product)
                    .eventType(eventType)
                    .createdAt(Instant.now())
                    .build();
            userEventRepository.save(event);
        }

        cacheEvictor.evictUser(userId);
    }
}
