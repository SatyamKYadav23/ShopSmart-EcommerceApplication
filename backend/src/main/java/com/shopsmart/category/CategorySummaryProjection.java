package com.shopsmart.category;

public interface CategorySummaryProjection {

    Long getId();

    String getName();

    String getSlug();

    Long getProductCount();
}
