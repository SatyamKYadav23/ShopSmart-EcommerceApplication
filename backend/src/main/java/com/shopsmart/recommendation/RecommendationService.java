package com.shopsmart.recommendation;

import com.shopsmart.common.ResourceNotFoundException;
import com.shopsmart.product.Product;
import com.shopsmart.product.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RecommendationService {

    private final ProductRepository productRepository;
    private final RecommendationProperties properties;
    private final ScoreCalculator scoreCalculator;

    public List<RecommendedProduct> getTrending(int limit) {
        long factor = properties.getPopularityPurchaseFactor();
        long maxPopularityRaw = productRepository.findMaxPopularityRaw(factor);

        int candidateLimit = properties.getCandidateLimit();
        List<Product> candidates = productRepository.findTrendingCandidates(factor, PageRequest.of(0, candidateLimit));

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
                .map(sp -> mapToRecommendedProduct(sp.product, sp.displayScore, "Trending right now"))
                .toList();
    }

    public List<RecommendedProduct> getNewArrivals(int limit) {
        List<Product> products = productRepository.findNewArrivals(PageRequest.of(0, limit));

        return products.stream()
                .map(p -> {
                    double recencyScore = scoreCalculator.recencyScore(p.getCreatedAt());
                    int displayScore = scoreCalculator.displayScore(recencyScore);
                    return mapToRecommendedProduct(p, displayScore, "New arrival");
                })
                .toList();
    }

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
                .map(s -> mapToRecommendedProduct(s.product, s.displayScore, s.reason))
                .toList();
    }

    private RecommendedProduct mapToRecommendedProduct(Product p, int score, String reason) {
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
                null
        );
    }
}
