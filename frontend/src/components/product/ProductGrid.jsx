import React from 'react';
import ProductCard from './ProductCard';
import ProductCardSkeleton from '../ui/ProductCardSkeleton';

export default function ProductGrid({
  products = [],
  loading = false,
  skeletonCount = 12,
  className = '',
}) {
  if (loading && (!products || products.length === 0)) {
    return (
      <div
        className={`grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 ${className}`}
        aria-busy="true"
        aria-label="Loading products"
      >
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <ProductCardSkeleton key={`skeleton-${i}`} />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 ${className}`}
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
