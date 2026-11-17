import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import ProductGrid from '../product/ProductGrid';

const SUBTITLES = {
  RECOMMENDED_FOR_YOU: 'Based on what you browse, save and buy',
  BECAUSE_YOU_VIEWED: 'More like what you have been looking at',
  TRENDING: 'What shoppers love right now',
  NEW_ARRIVALS: 'Fresh in the store',
};

function getSeeAllTarget(key, items) {
  switch (key) {
    case 'TRENDING':
      return '/products?sort=popular';
    case 'NEW_ARRIVALS':
      return '/products?sort=newest';
    case 'BECAUSE_YOU_VIEWED': {
      const firstCatId = items?.[0]?.categoryId;
      return firstCatId ? `/products?categoryId=${firstCatId}` : '/products';
    }
    case 'RECOMMENDED_FOR_YOU':
    default:
      return null;
  }
}

export default function RecommendationSection({
  section,
  isFirst = false,
  eagerFirstCount = 0,
  eagerFirst = 0,
}) {
  if (!section || !Array.isArray(section.items) || section.items.length === 0) {
    return null;
  }

  const { key, title, items } = section;
  const subtitle = SUBTITLES[key] || '';
  const seeAllTo = getSeeAllTarget(key, items);
  const headingId = `section-${key?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'rec'}`;
  const effectiveEager = eagerFirstCount || eagerFirst || (isFirst ? 4 : 0);

  return (
    <section aria-labelledby={headingId} className="my-10 animate-fade-rise">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2
            id={headingId}
            className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
          )}
        </div>

        {seeAllTo && (
          <Link
            to={seeAllTo}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded shrink-0 mb-0.5"
          >
            See all
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      <ProductGrid
        products={items}
        columns={4}
        eagerFirstCount={effectiveEager}
      />
    </section>
  );
}
