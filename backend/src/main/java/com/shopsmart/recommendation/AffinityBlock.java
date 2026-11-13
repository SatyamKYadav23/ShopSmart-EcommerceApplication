package com.shopsmart.recommendation;

import java.util.List;

public record AffinityBlock(
        List<CategoryAffinityDto> categories,
        List<BrandAffinityDto> brands
) {
}
