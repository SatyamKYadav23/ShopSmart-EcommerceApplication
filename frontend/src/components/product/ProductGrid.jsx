import React from 'react';
import ProductCard from './ProductCard';
import ProductCardSkeleton from '../ui/ProductCardSkeleton';
import cn from '../../utils/cn';

export default function ProductGrid({
  products = [],
  loading = false,
  skeletonCount = 12,
  className = '',
  columns,
  eagerFirstCount = 0,
}) {
  let gridCols = 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
  if (columns === 4 || columns === '4') {
    gridCols = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
  } else if (typeof columns === 'string' && columns) {
    gridCols = columns;
  }

  const containerClasses = cn(
    'grid gap-4 sm:gap-6',
    gridCols,
    className
  );

  if (loading && (!products || products.length === 0)) {
    return (
      <div
        className={containerClasses}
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
    <div className={containerClasses}>
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          reason={product.reason}
          eager={index < eagerFirstCount}
        />
      ))}
    </div>
  );
}
