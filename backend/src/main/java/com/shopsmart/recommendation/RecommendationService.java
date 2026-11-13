package com.shopsmart.recommendation;

import com.shopsmart.cart.CartItemRepository;
import com.shopsmart.category.Category;
import com.shopsmart.category.CategoryRepository;
import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.event.EventType;
import com.shopsmart.event.UserEventRepository;
import com.shopsmart.order.OrderItemRepository;
import com.shopsmart.order.OrderStatus;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import com.shopsmart.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RecommendationService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final UserEventRepository userEventRepository;
    private final CartItemRepository cartItemRepository;
    private final OrderItemRepository orderItemRepository;
    private final RecommendationProperties properties;
    private final ScoreCalculator scoreCalculator;
    private final AffinityBuilder affinityBuilder;
    private final Clock clock;

    @Cacheable(value = CacheConfig.GLOBAL_RECS_CACHE, key = "'trending:' + #limit")
    public List<RecommendedProduct> getTrending(int limit) {
        long factor = properties.getPopularityPurchaseFactor();
        long maxPopularityRaw = productRepository.findMaxPopularityRaw(factor);

        int candidateLimit = properties.getCandidateLimit();
        List<Product> candidates = productRepository.findTrendingCandidates(factor, PageRequest.of(0, candidateLimit));

        return computeTrending(candidates, maxPopularityRaw, limit, false, null, 0.0);
    }

    @Cacheable(value = CacheConfig.GLOBAL_RECS_CACHE, key = "'newArrivals:' + #limit")
    public List<RecommendedProduct> getNewArrivals(int limit) {
        List<Product> products = productRepository.findNewArrivals(PageRequest.of(0, limit));

        return products.stream()
                .map(p -> {
                    double recencyScore = scoreCalculator.recencyScore(p.getCreatedAt());
                    int displayScore = scoreCalculator.displayScore(recencyScore);
                    return mapToRecommendedProduct(p, displayScore, "New arrival", null);
                })
                .toList();
    }

    @Cacheable(value = CacheConfig.GLOBAL_RECS_CACHE, key = "'similar:' + #productId + ':' + #limit")
    public List<RecommendedProduct> getSimilar(Long productId, int limit) {
        Product target = productRepository.findById(productId)
                .filter(Product::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));

        String targetBrand = target.getBrand() != null ? target.getBrand().trim() : "";
        List<Product> candidates = productRepository.findSimilarCandidates(
                target.getId(),
                target.getCategory().getId(),
                targetBrand
        );

        record ScoredSimilarProduct(Product product, double score, int displayScore, String reason) {}

        RecommendationProperties.SimilarWeights weights = properties.getSimilar();
        BigDecimal targetPrice = target.getPrice();
        BigDecimal priceBandRatio = BigDecimal.valueOf(weights.priceBand());
        BigDecimal maxPriceDiff = targetPrice.multiply(priceBandRatio);

        List<ScoredSimilarProduct> scored = new ArrayList<>(candidates.size());
        for (Product candidate : candidates) {
            boolean sameCategory = candidate.getCategory().getId().equals(target.getCategory().getId());

            boolean sameBrand = !targetBrand.isEmpty()
                    && candidate.getBrand() != null
                    && targetBrand.equalsIgnoreCase(candidate.getBrand().trim());

            BigDecimal diff = candidate.getPrice().subtract(targetPrice).abs();
            boolean inPriceBand = diff.compareTo(maxPriceDiff) <= 0;

            double ratingScore = scoreCalculator.ratingScore(
                    candidate.getAvgRating().doubleValue(),
                    candidate.getRatingCount()
            );

            double score = (weights.category() * (sameCategory ? 1.0 : 0.0))
                    + (weights.brand() * (sameBrand ? 1.0 : 0.0))
                    + (weights.priceBandShare() * (inPriceBand ? 1.0 : 0.0))
                    + (weights.rating() * ratingScore);

            int displayScore = (int) Math.min(100L, Math.max(0L, Math.round(score * 100.0)));

            String reason = sameBrand
                    ? "More from " + candidate.getBrand().trim()
                    : "Similar in " + target.getCategory().getName();

            scored.add(new ScoredSimilarProduct(candidate, score, displayScore, reason));
        }

        Comparator<ScoredSimilarProduct> comparator = Comparator
                .<ScoredSimilarProduct>comparingDouble(s -> s.score).reversed()
                .thenComparing(Comparator.comparingInt((ScoredSimilarProduct s) -> s.product.getRatingCount()).reversed())
                .thenComparing(s -> s.product.getId());

        return scored.stream()
                .sorted(comparator)
                .limit(limit)
                .map(s -> mapToRecommendedProduct(s.product, s.displayScore, s.reason, null))
                .toList();
    }

    @Cacheable(value = CacheConfig.HOME_RECS_CACHE, key = "#userId", condition = "#userId != null")
    public HomeRecommendations getHomeRecommendations(Long userId) {
        if (userId == null) {
            return getGuestHomeRecommendations();
        }
        HomeData data = computeHomeData(userId, false);
        return new HomeRecommendations(data.personalized(), data.sections());
    }

    @Cacheable(value = CacheConfig.GLOBAL_RECS_CACHE, key = "'guestHome'")
    public HomeRecommendations getGuestHomeRecommendations() {
        HomeData data = computeHomeData(null, false);
        return new HomeRecommendations(data.personalized(), data.sections());
    }

    public ExplainResponse explainForUser(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User not found with id: " + userId);
        }
        HomeData data = computeHomeData(userId, true);
        return new ExplainResponse(data.personalized(), data.sections(), data.affinityBlock());
    }

    private record HomeData(
            boolean personalized,
            List<RecommendationSection> sections,
            AffinityBlock affinityBlock
    ) {}

    private HomeData computeHomeData(Long userId, boolean explain) {
        int homeSectionSize = properties.getHomeSectionSize();
        long factor = properties.getPopularityPurchaseFactor();

        if (userId == null) {
            List<RecommendationSection> sections = buildColdStartSections(homeSectionSize, explain, null, 0.0);
            return new HomeData(false, sections, new AffinityBlock(List.of(), List.of()));
        }

        Instant now = clock.instant();
        Instant lookbackCutoff = now.minus(Duration.ofDays(properties.getLookbackDays()));
        List<AffinityEvent> events = userEventRepository.findAffinityEvents(userId, lookbackCutoff);
        UserAffinity affinity = affinityBuilder.build(events);

        if (events.isEmpty() || affinity.empty()) {
            List<RecommendationSection> sections = buildColdStartSections(homeSectionSize, explain, affinity, 0.0);
            return new HomeData(false, sections, new AffinityBlock(List.of(), List.of()));
        }

        // Personalized
        Set<Long> excludedProductIds = new HashSet<>();
        if (properties.isExcludeCart()) {
            excludedProductIds.addAll(cartItemRepository.findProductIdsByUserId(userId));
        }
        Instant orderCutoff = now.minus(Duration.ofDays(properties.getExcludePurchasedDays()));
        excludedProductIds.addAll(orderItemRepository.findPurchasedProductIds(userId, OrderStatus.CANCELLED, orderCutoff));

        int candidateLimit = properties.getCandidateLimit();
        List<Product> trendingCandidates = productRepository.findTrendingCandidates(factor, PageRequest.of(0, candidateLimit));
        List<Long> topCategoryIds = affinityBuilder.topCategories(affinity, 3);

        Map<Long, Product> candidateMap = new LinkedHashMap<>();
        for (Product p : trendingCandidates) {
            if (!excludedProductIds.contains(p.getId())) {
                candidateMap.put(p.getId(), p);
            }
        }
        if (!topCategoryIds.isEmpty()) {
            List<Product> catCandidates = productRepository.findCandidatesInCategories(topCategoryIds);
            for (Product p : catCandidates) {
                if (!excludedProductIds.contains(p.getId())) {
                    candidateMap.putIfAbsent(p.getId(), p);
                }
            }
        }

        double maxPopularityRaw = candidateMap.values().stream()
                .mapToDouble(p -> scoreCalculator.popularityRaw(p.getPurchaseCount(), p.getViewCount()))
                .max().orElse(0.0);

        record ScoredCandidate(
                Product product,
                ScoreComponents components,
                double finalScore,
                int displayScore,
                String reason,
                ScoreBreakdown breakdown
        ) {}

        RecommendationProperties.Weights weights = properties.getWeights();
        List<ScoredCandidate> scoredCandidates = new ArrayList<>(candidateMap.size());

        for (Product p : candidateMap.values()) {
            long catId = p.getCategory().getId();
            double categoryScore = affinity.categoryAffinity().getOrDefault(catId, 0.0);

            String brand = p.getBrand();
            double brandScore = 0.0;
            if (brand != null && !brand.trim().isEmpty()) {
                String normalizedBrand = brand.trim().toLowerCase(Locale.ROOT);
                brandScore = affinity.brandAffinity().getOrDefault(normalizedBrand, 0.0);
            }

            double rawPop = scoreCalculator.popularityRaw(p.getPurchaseCount(), p.getViewCount());
            double popScore = scoreCalculator.popularityScore(rawPop, maxPopularityRaw);
            double ratScore = scoreCalculator.ratingScore(p.getAvgRating().doubleValue(), p.getRatingCount());
            double recScore = scoreCalculator.recencyScore(p.getCreatedAt());

            ScoreComponents comp = new ScoreComponents(categoryScore, brandScore, popScore, ratScore, recScore);
            double finalScore = comp.finalScore(weights);
            int displayScore = scoreCalculator.displayScore(finalScore);
            String reason = scoreCalculator.reason(comp, p.getCategory().getName(), p.getBrand());
            ScoreBreakdown breakdown = new ScoreBreakdown(categoryScore, brandScore, popScore, ratScore, recScore, finalScore);

            scoredCandidates.add(new ScoredCandidate(p, comp, finalScore, displayScore, reason, breakdown));
        }

        Comparator<ScoredCandidate> candidateComparator = Comparator
                .<ScoredCandidate>comparingDouble(sc -> sc.finalScore()).reversed()
                .thenComparing(Comparator.comparingDouble((ScoredCandidate sc) -> sc.components().popularity()).reversed())
                .thenComparing(sc -> sc.product().getId());

        List<ScoredCandidate> sortedCandidates = scoredCandidates.stream().sorted(candidateComparator).toList();

        // Section 1: RECOMMENDED_FOR_YOU with 2-pass diversity rule
        int maxPerCategory = properties.getMaxPerCategory();
        List<ScoredCandidate> recSelected = new ArrayList<>();
        Set<Long> recSelectedIds = new HashSet<>();
        Map<Long, Integer> categoryCounts = new HashMap<>();

        for (ScoredCandidate sc : sortedCandidates) {
            if (recSelected.size() >= homeSectionSize) {
                break;
            }
            Long catId = sc.product().getCategory().getId();
            int count = categoryCounts.getOrDefault(catId, 0);
            if (count < maxPerCategory) {
                recSelected.add(sc);
                recSelectedIds.add(sc.product().getId());
                categoryCounts.put(catId, count + 1);
            }
        }

        if (recSelected.size() < homeSectionSize) {
            for (ScoredCandidate sc : sortedCandidates) {
                if (recSelected.size() >= homeSectionSize) {
                    break;
                }
                if (!recSelectedIds.contains(sc.product().getId())) {
                    recSelected.add(sc);
                    recSelectedIds.add(sc.product().getId());
                }
            }
        }

        List<RecommendedProduct> recItems = recSelected.stream()
                .map(sc -> mapToRecommendedProduct(sc.product(), sc.displayScore(), sc.reason(), explain ? sc.breakdown() : null))
                .toList();

        // Section 2: BECAUSE_YOU_VIEWED
        Map<Long, String> categoryNames = new HashMap<>();
        for (AffinityEvent e : events) {
            if (e.categoryName() != null) {
                categoryNames.put(e.categoryId(), e.categoryName());
            }
        }
        for (Long catId : affinity.categoryAffinity().keySet()) {
            if (!categoryNames.containsKey(catId)) {
                categoryRepository.findById(catId).ifPresent(c -> categoryNames.put(c.getId(), c.getName()));
            }
        }

        Optional<AffinityEvent> recentViewOrCart = events.stream()
                .filter(e -> e.type() == EventType.VIEW || e.type() == EventType.CART)
                .findFirst();

        RecommendationSection becauseSection = null;
        if (recentViewOrCart.isPresent()) {
            Long becauseCatId = recentViewOrCart.get().categoryId();
            String becauseCatName = categoryNames.getOrDefault(becauseCatId, "this category");

            Set<Long> recent5Viewed = events.stream()
                    .filter(e -> e.type() == EventType.VIEW)
                    .map(AffinityEvent::productId)
                    .distinct()
                    .limit(5)
                    .collect(Collectors.toSet());

            int becauseSize = properties.getBecauseViewedSize();
            List<RecommendedProduct> becauseItems = sortedCandidates.stream()
                    .filter(sc -> sc.product().getCategory().getId().equals(becauseCatId))
                    .filter(sc -> !recent5Viewed.contains(sc.product().getId()))
                    .limit(becauseSize)
                    .map(sc -> mapToRecommendedProduct(sc.product(), sc.displayScore(), sc.reason(), explain ? sc.breakdown() : null))
                    .toList();

            if (!becauseItems.isEmpty()) {
                becauseSection = new RecommendationSection(
                        "BECAUSE_YOU_VIEWED",
                        "Because you viewed " + becauseCatName,
                        becauseItems
                );
            }
        }

        // Section 3: TRENDING
        long globalMaxPop = productRepository.findMaxPopularityRaw(factor);
        List<RecommendedProduct> trendingItems = computeTrending(
                trendingCandidates,
                globalMaxPop,
                homeSectionSize,
                explain,
                affinity,
                maxPopularityRaw
        );

        // Section 4: NEW_ARRIVALS
        List<Product> newArrivalProducts = productRepository.findNewArrivals(PageRequest.of(0, homeSectionSize));
        List<RecommendedProduct> newArrivalItems = newArrivalProducts.stream()
                .map(p -> {
                    double recencyScore = scoreCalculator.recencyScore(p.getCreatedAt());
                    int displayScore = scoreCalculator.displayScore(recencyScore);
                    ScoreBreakdown breakdown = explain ? computeBreakdown(p, affinity, maxPopularityRaw) : null;
                    return mapToRecommendedProduct(p, displayScore, "New arrival", breakdown);
                })
                .toList();

        List<RecommendationSection> sections = new ArrayList<>(4);
        sections.add(new RecommendationSection("RECOMMENDED_FOR_YOU", "Recommended for You", recItems));
        if (becauseSection != null) {
            sections.add(becauseSection);
        }
        sections.add(new RecommendationSection("TRENDING", "Trending Now", trendingItems));
        sections.add(new RecommendationSection("NEW_ARRIVALS", "New Arrivals", newArrivalItems));

        AffinityBlock affinityBlock = buildAffinityBlock(affinity, categoryNames);

        return new HomeData(true, sections, affinityBlock);
    }

    private List<RecommendationSection> buildColdStartSections(int limit, boolean explain, UserAffinity affinity, double maxPopRaw) {
        long factor = properties.getPopularityPurchaseFactor();
        long maxPopularityRaw = productRepository.findMaxPopularityRaw(factor);
        int candidateLimit = properties.getCandidateLimit();
        List<Product> trendingCandidates = productRepository.findTrendingCandidates(factor, PageRequest.of(0, candidateLimit));

        List<RecommendedProduct> trendingItems = computeTrending(
                trendingCandidates,
                maxPopularityRaw,
                limit,
                explain,
                affinity,
                maxPopRaw
        );

        List<Product> newArrivalProducts = productRepository.findNewArrivals(PageRequest.of(0, limit));
        List<RecommendedProduct> newArrivalItems = newArrivalProducts.stream()
                .map(p -> {
                    double recencyScore = scoreCalculator.recencyScore(p.getCreatedAt());
                    int displayScore = scoreCalculator.displayScore(recencyScore);
                    ScoreBreakdown breakdown = explain ? computeBreakdown(p, affinity, maxPopRaw) : null;
                    return mapToRecommendedProduct(p, displayScore, "New arrival", breakdown);
                })
                .toList();

        return List.of(
                new RecommendationSection("TRENDING", "Trending Now", trendingItems),
                new RecommendationSection("NEW_ARRIVALS", "New Arrivals", newArrivalItems)
        );
    }

    private List<RecommendedProduct> computeTrending(
            List<Product> candidates,
            long maxPopularityRaw,
            int limit,
            boolean explain,
            UserAffinity affinity,
            double userMaxPopRaw
    ) {
        record ScoredProduct(Product product, double score, int displayScore) {}

        double popWeight = properties.getTrending().popularity();
        double ratWeight = properties.getTrending().rating();

        List<ScoredProduct> scored = new ArrayList<>(candidates.size());
        for (Product p : candidates) {
            double raw = scoreCalculator.popularityRaw(p.getPurchaseCount(), p.getViewCount());
            double popScore = scoreCalculator.popularityScore(raw, (double) maxPopularityRaw);
            double ratScore = scoreCalculator.ratingScore(p.getAvgRating().doubleValue(), p.getRatingCount());
            double score = (popWeight * popScore) + (ratWeight * ratScore);
            int displayScore = (int) Math.min(100L, Math.max(0L, Math.round(score * 100.0)));
            scored.add(new ScoredProduct(p, score, displayScore));
        }

        Comparator<ScoredProduct> comparator = Comparator
                .<ScoredProduct>comparingDouble(sp -> sp.score).reversed()
                .thenComparing(Comparator.comparingLong((ScoredProduct sp) -> sp.product.getPurchaseCount()).reversed())
                .thenComparing(sp -> sp.product.getId());

        return scored.stream()
                .sorted(comparator)
                .limit(limit)
                .map(sp -> {
                    ScoreBreakdown breakdown = explain ? computeBreakdown(sp.product, affinity, userMaxPopRaw) : null;
                    return mapToRecommendedProduct(sp.product, sp.displayScore, "Trending right now", breakdown);
                })
                .toList();
    }

    private ScoreBreakdown computeBreakdown(Product p, UserAffinity affinity, double maxPopularityRaw) {
        long catId = p.getCategory().getId();
        double categoryScore = (affinity != null && affinity.categoryAffinity() != null)
                ? affinity.categoryAffinity().getOrDefault(catId, 0.0)
                : 0.0;

        String brand = p.getBrand();
        double brandScore = 0.0;
        if (affinity != null && affinity.brandAffinity() != null && brand != null && !brand.trim().isEmpty()) {
            String normalizedBrand = brand.trim().toLowerCase(Locale.ROOT);
            brandScore = affinity.brandAffinity().getOrDefault(normalizedBrand, 0.0);
        }

        double rawPop = scoreCalculator.popularityRaw(p.getPurchaseCount(), p.getViewCount());
        double popScore = scoreCalculator.popularityScore(rawPop, maxPopularityRaw);
        double ratScore = scoreCalculator.ratingScore(p.getAvgRating().doubleValue(), p.getRatingCount());
        double recScore = scoreCalculator.recencyScore(p.getCreatedAt());

        RecommendationProperties.Weights weights = properties.getWeights();
        double finalScore = (weights.category() * categoryScore)
                + (weights.brand() * brandScore)
                + (weights.popularity() * popScore)
                + (weights.rating() * ratScore)
                + (weights.recency() * recScore);

        return new ScoreBreakdown(categoryScore, brandScore, popScore, ratScore, recScore, finalScore);
    }

    private AffinityBlock buildAffinityBlock(UserAffinity affinity, Map<Long, String> categoryNames) {
        if (affinity == null || affinity.empty()) {
            return new AffinityBlock(List.of(), List.of());
        }

        List<CategoryAffinityDto> categories = affinity.categoryAffinity().entrySet().stream()
                .sorted(Comparator.<Map.Entry<Long, Double>>comparingDouble(Map.Entry::getValue).reversed()
                        .thenComparing(Map.Entry::getKey))
                .map(entry -> new CategoryAffinityDto(
                        entry.getKey(),
                        categoryNames.getOrDefault(entry.getKey(), "Unknown"),
                        entry.getValue()
                ))
                .toList();

        List<BrandAffinityDto> brands = affinity.brandAffinity().entrySet().stream()
                .sorted(Comparator.<Map.Entry<String, Double>>comparingDouble(Map.Entry::getValue).reversed()
                        .thenComparing(Map.Entry::getKey))
                .map(entry -> new BrandAffinityDto(entry.getKey(), entry.getValue()))
                .toList();

        return new AffinityBlock(categories, brands);
    }

    private RecommendedProduct mapToRecommendedProduct(Product p, int score, String reason, ScoreBreakdown breakdown) {
        return new RecommendedProduct(
                p.getId(),
                p.getName(),
                p.getPrice(),
                p.getBrand(),
                p.getCategory().getId(),
                p.getCategory().getName(),
                p.getImageUrl(),
                p.getAvgRating(),
                p.getRatingCount(),
                p.getStock(),
                score,
                reason,
                breakdown
        );
    }
}
