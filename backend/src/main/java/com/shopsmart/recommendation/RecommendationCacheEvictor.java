package com.shopsmart.recommendation;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Slf4j
@Component
@RequiredArgsConstructor
public class RecommendationCacheEvictor {

    private final CacheManager cacheManager;

    public void evictUser(Long userId) {
        if (userId == null) {
            return;
        }
        execute(() -> {
            Cache cache = cacheManager.getCache(CacheConfig.HOME_RECS_CACHE);
            if (cache != null) {
                log.debug("Evicting user {} from homeRecs cache", userId);
                cache.evict(userId);
            }
        });
    }

    public void evictAllHome() {
        execute(() -> {
            Cache cache = cacheManager.getCache(CacheConfig.HOME_RECS_CACHE);
            if (cache != null) {
                log.debug("Clearing homeRecs cache");
                cache.clear();
            }
        });
    }

    public void evictGlobal() {
        execute(() -> {
            Cache cache = cacheManager.getCache(CacheConfig.GLOBAL_RECS_CACHE);
            if (cache != null) {
                log.debug("Clearing globalRecs cache");
                cache.clear();
            }
        });
    }

    private void execute(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }
}
