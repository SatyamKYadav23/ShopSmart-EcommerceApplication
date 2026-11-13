package com.shopsmart.recommendation;

import com.github.benmanes.caffeine.cache.Caffeine;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.NoOpCacheManager;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;
import java.util.List;

@Configuration
@EnableCaching
@RequiredArgsConstructor
public class CacheConfig {

    public static final String HOME_RECS_CACHE = "homeRecs";
    public static final String GLOBAL_RECS_CACHE = "globalRecs";

    private final RecommendationProperties properties;

    @Bean
    public CacheManager cacheManager() {
        if (!properties.isCacheEnabled()) {
            return new NoOpCacheManager();
        }

        CaffeineCache homeRecsCache = new CaffeineCache(
                HOME_RECS_CACHE,
                Caffeine.newBuilder()
                        .expireAfterWrite(Duration.ofSeconds(properties.getCacheTtlSeconds()))
                        .maximumSize(10_000)
                        .build()
        );

        CaffeineCache globalRecsCache = new CaffeineCache(
                GLOBAL_RECS_CACHE,
                Caffeine.newBuilder()
                        .expireAfterWrite(Duration.ofSeconds(properties.getGlobalCacheTtlSeconds()))
                        .maximumSize(500)
                        .build()
        );

        SimpleCacheManager cacheManager = new SimpleCacheManager();
        cacheManager.setCaches(List.of(homeRecsCache, globalRecsCache));
        return cacheManager;
    }
}
