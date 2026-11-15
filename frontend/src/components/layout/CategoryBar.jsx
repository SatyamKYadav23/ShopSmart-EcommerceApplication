import React from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import useCategories, { _resetCategoryCache } from '../../hooks/useCategories';
import cn from '../../utils/cn';

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export { _resetCategoryCache };

export default function CategoryBar() {
  const { categories, loading, error } = useCategories();

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const activeCategoryId = searchParams.get('categoryId');
  const isProductsPage = location.pathname === '/products';
  const isAllActive = isProductsPage && !activeCategoryId;

  if (error) {
    return null;
  }

  return (
    <nav
      aria-label="Product categories"
      className="bg-white border-b border-slate-100 py-2"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className="flex items-center gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {loading ? (
            // Skeleton pills
            Array.from({ length: 6 }).map((_, i) => (
              <div
                key={`cat-skeleton-${i}`}
                className="shrink-0 h-7 w-20 rounded-full bg-slate-200 animate-pulse"
              />
            ))
          ) : (
            <>
              <Link
                to="/products"
                className={cn(
                  'shrink-0 px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  isAllActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                )}
              >
                All
              </Link>
              {Array.isArray(categories) &&
                categories.map((cat) => {
                  const isActive = isProductsPage && String(cat.id) === activeCategoryId;
                  return (
                    <Link
                      key={cat.id}
                      to={`/products?categoryId=${cat.id}`}
                      className={cn(
                        'shrink-0 px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                        isActive
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                      )}
                    >
                      {cat.name}
                    </Link>
                  );
                })}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
