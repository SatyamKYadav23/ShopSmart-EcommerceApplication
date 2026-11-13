package com.shopsmart.recommendation;

import com.shopsmart.common.BadRequestException;
import com.shopsmart.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recommendations")
@RequiredArgsConstructor
public class RecommendationController {

    private final RecommendationService recommendationService;

    @GetMapping("/home")
    public HomeRecommendations getHomeRecommendations() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Long userId = null;
        if (auth != null && auth.getPrincipal() instanceof AuthenticatedUser user) {
            userId = user.id();
        }
        if (userId != null) {
            return recommendationService.getHomeRecommendations(userId);
        } else {
            return recommendationService.getGuestHomeRecommendations();
        }
    }

    @GetMapping("/trending")
    public List<RecommendedProduct> getTrending(@RequestParam(defaultValue = "12") int limit) {
        if (limit < 1 || limit > 50) {
            throw new BadRequestException("Limit must be between 1 and 50");
        }
        return recommendationService.getTrending(limit);
    }

    @GetMapping("/new-arrivals")
    public List<RecommendedProduct> getNewArrivals(@RequestParam(defaultValue = "12") int limit) {
        if (limit < 1 || limit > 50) {
            throw new BadRequestException("Limit must be between 1 and 50");
        }
        return recommendationService.getNewArrivals(limit);
    }

    @GetMapping("/similar/{productId}")
    public List<RecommendedProduct> getSimilar(
            @PathVariable Long productId,
            @RequestParam(defaultValue = "8") int limit
    ) {
        if (limit < 1 || limit > 24) {
            throw new BadRequestException("Limit must be between 1 and 24");
        }
        return recommendationService.getSimilar(productId, limit);
    }
}
