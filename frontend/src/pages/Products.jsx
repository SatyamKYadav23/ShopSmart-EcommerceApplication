import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, Search } from 'lucide-react';
import Container from '../components/ui/Container';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Drawer from '../components/ui/Drawer';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Pagination from '../components/ui/Pagination';
import ProductGrid from '../components/product/ProductGrid';
import FilterPanel from '../components/product/filters/FilterPanel';
import ActiveFilters from '../components/product/filters/ActiveFilters';
import useFetch from '../hooks/useFetch';
import useCategories from '../hooks/useCategories';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getProducts } from '../api/products';
import { getErrorMessage } from '../utils/errors';
import { DEFAULT_PAGE_SIZE } from '../utils/constants';

const VALID_SORTS = ['newest', 'popular', 'price_asc', 'price_desc', 'rating'];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most popular' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top rated' },
];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Parse URL search params with safe fallbacks
  const q = searchParams.get('q') || '';
  const categoryId = searchParams.get('categoryId') || '';
  const brand = searchParams.get('brand') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minRating = searchParams.get('minRating') || '';

  const rawSort = searchParams.get('sort');
  const sort = VALID_SORTS.includes(rawSort) ? rawSort : 'newest';

  const rawPage = parseInt(searchParams.get('page'), 10);
  const page = !isNaN(rawPage) && rawPage >= 1 ? rawPage : 1;

  const { categories } = useCategories();

  // Resolve category name
  const currentCategory = useMemo(() => {
    if (!categoryId) return null;
    return categories.find((c) => String(c.id) === String(categoryId));
  }, [categoryId, categories]);

  // Derive heading
  const heading = useMemo(() => {
    if (currentCategory) return currentCategory.name;
    if (q) return `Results for "${q}"`;
    return 'All products';
  }, [currentCategory, q]);

  useDocumentTitle(heading);

  // Prepare API fetcher with 0-based page
  const fetchProducts = useCallback(() => {
    return getProducts({
      q: q || undefined,
      categoryId: categoryId || undefined,
      brand: brand || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      minRating: minRating || undefined,
      sort,
      page: page - 1,
      size: DEFAULT_PAGE_SIZE,
    });
  }, [q, categoryId, brand, minPrice, maxPrice, minRating, sort, page]);

  const { data, error, loading, reload } = useFetch(fetchProducts, [
    q,
    categoryId,
    brand,
    minPrice,
    maxPrice,
    minRating,
    sort,
    page,
  ]);

  // URL state modifiers
  const updateParams = useCallback(
    (newParams, resetPage = true) => {
      const next = new URLSearchParams(searchParams);

      for (const [key, value] of Object.entries(newParams)) {
        if (value === undefined || value === null || value === '') {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      }

      if (resetPage) {
        next.delete('page');
      }

      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const handleFilterChange = useCallback(
    (updatedFilters) => {
      updateParams(updatedFilters, true);
    },
    [updateParams]
  );

  const handleSortChange = (e) => {
    const newSort = e.target.value;
    updateParams({ sort: newSort === 'newest' ? '' : newSort }, true);
  };

  const handlePageChange = (zeroBasedPage) => {
    const targetPage = zeroBasedPage + 1;
    updateParams({ page: targetPage === 1 ? '' : String(targetPage) }, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearAllFilters = useCallback(() => {
    const next = new URLSearchParams();
    if (q) {
      // Keep search text unless explicitly cleared
      next.set('q', q);
    }
    setSearchParams(next);
  }, [q, setSearchParams]);

  const handleRemoveFilter = useCallback(
    (filterKey) => {
      if (filterKey === 'price') {
        updateParams({ minPrice: '', maxPrice: '' }, true);
      } else {
        updateParams({ [filterKey]: '' }, true);
      }
    },
    [updateParams]
  );

  // Count active filters (excluding q and sort/page)
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (categoryId) count += 1;
    if (brand) count += 1;
    if (minPrice || maxPrice) count += 1;
    if (minRating) count += 1;
    return count;
  }, [categoryId, brand, minPrice, maxPrice, minRating]);

  // Summary calculation
  const totalElements = data?.totalElements || 0;
  const startCount = totalElements === 0 ? 0 : (page - 1) * DEFAULT_PAGE_SIZE + 1;
  const endCount = Math.min(page * DEFAULT_PAGE_SIZE, totalElements);

  const filterProps = {
    filters: { categoryId, brand, minPrice, maxPrice, minRating },
    onChange: handleFilterChange,
    onClearAll: handleClearAllFilters,
  };

  return (
    <div className="py-6 sm:py-8 flex-1">
      <Container>
        {/* Top Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {heading}
            </h1>
            <p
              aria-live="polite"
              className="text-xs sm:text-sm text-slate-500 mt-1"
            >
              {totalElements > 0
                ? `Showing ${startCount}-${endCount} of ${totalElements} results`
                : 'Showing 0 results'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Mobile Filters Trigger */}
            <div className="lg:hidden">
              <Button
                variant="secondary"
                size="md"
                leftIcon={<SlidersHorizontal className="w-4 h-4" />}
                onClick={() => setMobileDrawerOpen(true)}
              >
                Filters {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ''}
              </Button>
            </div>

            {/* Sort Dropdown */}
            <div className="w-44 sm:w-48">
              <Select
                id="products-sort"
                value={sort}
                onChange={handleSortChange}
                options={SORT_OPTIONS}
                aria-label="Sort products by"
              />
            </div>
          </div>
        </div>

        {/* Main Content: Left Filters + Right Products Grid */}
        <div className="flex items-start gap-8">
          {/* Desktop Left Sidebar Filter Panel */}
          <aside className="hidden lg:block w-64 xl:w-72 shrink-0 sticky top-24">
            <FilterPanel {...filterProps} />
          </aside>

          {/* Right Product Area */}
          <div className="flex-1 min-w-0">
            {/* Active filter chips */}
            <ActiveFilters
              filters={{ q, categoryId, brand, minPrice, maxPrice, minRating }}
              categoryName={currentCategory?.name || ''}
              onRemove={handleRemoveFilter}
              onClearAll={handleClearAllFilters}
            />

            {/* Error State */}
            {error ? (
              <ErrorState
                message={getErrorMessage(error)}
                onRetry={reload}
              />
            ) : loading && !data ? (
              /* First-load Skeleton Grid */
              <ProductGrid loading={true} skeletonCount={DEFAULT_PAGE_SIZE} />
            ) : totalElements === 0 ? (
              /* Empty State */
              <EmptyState
                icon={<Search className="w-7 h-7 text-indigo-600" />}
                title="No products found"
                description={
                  activeFiltersCount > 0 || q
                    ? 'Try adjusting or clearing your filters to discover what you are looking for.'
                    : 'We couldn’t find any products in our catalog right now.'
                }
                action={
                  activeFiltersCount > 0 || q ? (
                    <Button onClick={handleClearAllFilters}>Clear all filters</Button>
                  ) : (
                    <Button to="/products">Browse all products</Button>
                  )
                }
              />
            ) : (
              /* Product Grid & Pagination */
              <div
                className={loading ? 'opacity-60 pointer-events-none transition-opacity duration-150' : ''}
                aria-busy={loading}
              >
                <ProductGrid products={data.content || []} />

                {/* Pagination */}
                {data.totalPages > 1 && (
                  <div className="mt-8 pt-6 border-t border-slate-200/80 flex justify-center">
                    <Pagination
                      page={data.page}
                      totalPages={data.totalPages}
                      onChange={handlePageChange}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Container>

      {/* Mobile Drawer Filter Panel */}
      <Drawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title={`Filters ${activeFiltersCount > 0 ? `(${activeFiltersCount})` : ''}`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClearAllFilters}
            >
              Clear all
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setMobileDrawerOpen(false)}
            >
              Show results
            </Button>
          </>
        }
      >
        <FilterPanel {...filterProps} />
      </Drawer>
    </div>
  );
}
