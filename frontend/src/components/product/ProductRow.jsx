import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';
import ProductCardSkeleton from '../ui/ProductCardSkeleton';
import cn from '../../utils/cn';

export default function ProductRow({
  title,
  products = [],
  loading = false,
  seeAllTo,
  className = '',
  eagerFirstCount = 0,
  hideHeader = false,
}) {
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 5);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 5);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState, products, loading]);

  const handleScroll = (direction) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = el.clientWidth * 0.85;
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  if (!loading && (!products || products.length === 0)) {
    return null;
  }

  const headingId = title
    ? `row-heading-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    : undefined;
  const isSection = Boolean(title) && !hideHeader;
  const Tag = isSection ? 'section' : 'div';
  const tagProps = isSection
    ? { 'aria-labelledby': headingId }
    : title
    ? { 'aria-label': title }
    : {};

  const prevAriaLabel = title ? `Scroll ${title} left` : 'Previous products';
  const nextAriaLabel = title ? `Scroll ${title} right` : 'Next products';
  const scrollRegionLabel = title ? `${title} items` : 'Product items';

  return (
    <Tag className={cn('relative', isSection && 'my-8', className)} {...tagProps}>
      {/* Header */}
      {title && !hideHeader && (
        <div className="flex items-center justify-between mb-4">
          <h2
            id={headingId}
            className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
          >
            {title}
          </h2>

          <div className="flex items-center gap-2">
            {seeAllTo && (
              <Link
                to={seeAllTo}
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 mr-2 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
              >
                See all
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}

            {/* Desktop navigation arrows */}
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                disabled={!canScrollLeft}
                aria-label={prevAriaLabel}
                className={cn(
                  'p-2 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs transition-colors',
                  'hover:bg-slate-50 hover:text-slate-900',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  'disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-slate-700'
                )}
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                disabled={!canScrollRight}
                aria-label={nextAriaLabel}
                className={cn(
                  'p-2 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs transition-colors',
                  'hover:bg-slate-50 hover:text-slate-900',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  'disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-slate-700'
                )}
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Row container with fade edges */}
      <div className="relative">
        {/* Left Fade */}
        <div
          className={cn(
            'pointer-events-none absolute left-0 top-0 bottom-0 w-8 md:w-12 bg-gradient-to-r from-white to-transparent z-10 transition-opacity duration-200',
            canScrollLeft ? 'opacity-100' : 'opacity-0'
          )}
          aria-hidden="true"
        />

        {/* Scroll Area */}
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollState}
          role="region"
          tabIndex={0}
          aria-label={scrollRegionLabel}
          aria-busy={loading ? 'true' : undefined}
          className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 pt-1 px-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
        >
          {loading
            ? Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="w-60 sm:w-64 md:w-72 shrink-0 snap-start"
                >
                  <ProductCardSkeleton />
                </div>
              ))
            : products.map((product, index) => (
                <div
                  key={product.id}
                  className="w-60 sm:w-64 md:w-72 shrink-0 snap-start"
                >
                  <ProductCard
                    product={product}
                    reason={product.reason}
                    eager={index < eagerFirstCount}
                  />
                </div>
              ))}
        </div>

        {/* Right Fade */}
        <div
          className={cn(
            'pointer-events-none absolute right-0 top-0 bottom-0 w-8 md:w-12 bg-gradient-to-l from-white to-transparent z-10 transition-opacity duration-200',
            canScrollRight ? 'opacity-100' : 'opacity-0'
          )}
          aria-hidden="true"
        />
      </div>
    </Tag>
  );
}
