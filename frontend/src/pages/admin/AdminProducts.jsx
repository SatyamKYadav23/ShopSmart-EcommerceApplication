import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Plus, X, Package } from 'lucide-react';
import { getAdminProducts, restoreProduct } from '../../api/admin';
import { deactivateProduct } from '../../api/products';
import useCategories from '../../hooks/useCategories';
import { formatCurrency } from '../../utils/format';
import { getErrorMessage } from '../../utils/errors';
import cn from '../../utils/cn';

import AdminPageHeader from '../../components/admin/AdminPageHeader';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import RatingStars from '../../components/ui/RatingStars';
import Skeleton from '../../components/ui/Skeleton';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import { useToast } from '../../components/ui/Toast';

const VALID_STATUSES = ['all', 'active', 'inactive'];
const VALID_SORTS = [
  'newest',
  'name_asc',
  'price_asc',
  'price_desc',
  'stock_asc',
  'popular',
];

function ProductThumbnail({ src, alt }) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0"
        aria-hidden="true"
      >
        <Package className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || ''}
      onError={() => setHasError(true)}
      className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0 border border-slate-200"
    />
  );
}

export default function AdminProducts() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories } = useCategories();

  // Document title
  useEffect(() => {
    document.title = 'Admin - Products';
  }, []);

  // Parse URL search params with fallback to defaults
  const rawQ = searchParams.get('q') || '';
  const rawCategoryId = searchParams.get('categoryId') || '';
  const rawStatus = searchParams.get('status');
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'all';

  const rawSort = searchParams.get('sort');
  const sort = VALID_SORTS.includes(rawSort) ? rawSort : 'newest';

  const rawPage = parseInt(searchParams.get('page'), 10);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  // Search input with 400ms debounce
  const [searchInput, setSearchInput] = useState(rawQ);
  const searchTimerRef = useRef(null);

  // Synchronize local search input if URL changes externally
  useEffect(() => {
    Promise.resolve().then(() => {
      setSearchInput(rawQ);
    });
  }, [rawQ]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  // Helper to update URL search params and reset page to 1 on filter/sort changes
  const updateFilters = useCallback(
    (updates) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(updates)) {
          if (
            value === undefined ||
            value === null ||
            value === '' ||
            (key === 'status' && value === 'all') ||
            (key === 'sort' && value === 'newest')
          ) {
            next.delete(key);
          } else {
            next.set(key, String(value));
          }
        }
        // Changing filters or sort always resets page to 1
        if (!('page' in updates)) {
          next.delete('page');
        }
        return next;
      });
    },
    [setSearchParams]
  );

  const handleSearchInputChange = (e) => {
    const val = e.target.value;
    setSearchInput(val);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      updateFilters({ q: val.trim() || undefined });
    }, 400);
  };

  const handleClearFilters = () => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    setSearchInput('');
    setSearchParams({});
  };

  // Data fetching state
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Stale request guard
  const activeRequestIdRef = useRef(0);

  const fetchProducts = useCallback(() => {
    const requestId = ++activeRequestIdRef.current;
    Promise.resolve().then(() => {
      setLoading(true);
      setError(null);
    });

    const apiParams = {
      q: rawQ || undefined,
      categoryId: rawCategoryId || undefined,
      status: status,
      sort: sort,
      page: page - 1, // 0-based API page
      size: 10,
    };

    getAdminProducts(apiParams)
      .then((res) => {
        if (requestId === activeRequestIdRef.current) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (requestId === activeRequestIdRef.current) {
          setError(err);
          setLoading(false);
        }
      });
  }, [rawQ, rawCategoryId, status, sort, page]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts, reloadKey]);

  // Action states: modal for deactivate, action loaders
  const [modalProduct, setModalProduct] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [restoringProductId, setRestoringProductId] = useState(null);

  // Handle Deactivate Confirm
  const handleConfirmDeactivate = async () => {
    if (!modalProduct || actionLoading) return;
    setActionLoading(true);
    try {
      await deactivateProduct(modalProduct.id);
      toast.success(`Product "${modalProduct.name}" deactivated`);
      setModalProduct(null);
      fetchProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Restore
  const handleRestore = async (product) => {
    if (restoringProductId) return;
    setRestoringProductId(product.id);
    try {
      await restoreProduct(product.id);
      toast.success(`Product "${product.name}" restored`);
      fetchProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRestoringProductId(null);
    }
  };

  // Clear filters
  const isFiltered = Boolean(
    rawQ || rawCategoryId || status !== 'all' || sort !== 'newest' || page !== 1
  );

  // Pagination change
  const handlePageChange = (zeroBasedPage) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (zeroBasedPage <= 0) {
        next.delete('page');
      } else {
        next.set('page', String(zeroBasedPage + 1));
      }
      return next;
    });
  };

  // Summary calculation
  const totalElements = data?.totalElements || 0;
  const totalPages = data?.totalPages || 0;
  const startCount = totalElements === 0 ? 0 : (page - 1) * 10 + 1;
  const endCount = totalElements === 0 ? 0 : Math.min(page * 10, totalElements);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Products"
        description="Manage your product catalog, prices, inventory, and visibility."
        actions={
          <Button
            to="/admin/products/new"
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add product
          </Button>
        }
      />

      {/* Toolbar */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="w-full sm:w-72">
              <Input
                id="admin-products-search"
                aria-label="Search products"
                placeholder="Search name or brand..."
                value={searchInput}
                onChange={handleSearchInputChange}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="w-full sm:w-48">
              <Select
                id="admin-products-category"
                aria-label="Filter by category"
                value={rawCategoryId}
                onChange={(e) =>
                  updateFilters({ categoryId: e.target.value || undefined })
                }
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>

            {/* Status Segmented Control */}
            <div
              role="group"
              aria-label="Filter by status"
              className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80 shrink-0 self-start sm:self-auto"
            >
              {['all', 'active', 'inactive'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => updateFilters({ status: st })}
                  aria-pressed={status === st}
                  className={cn(
                    'px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-all',
                    status === st
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {st === 'all'
                    ? 'All'
                    : st === 'active'
                    ? 'Active'
                    : 'Inactive'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <div className="w-48">
              <Select
                id="admin-products-sort"
                aria-label="Sort products"
                value={sort}
                onChange={(e) => updateFilters({ sort: e.target.value })}
              >
                <option value="newest">Newest</option>
                <option value="name_asc">Name A-Z</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="stock_asc">Lowest stock</option>
                <option value="popular">Most popular</option>
              </Select>
            </div>

            {isFiltered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                leftIcon={<X className="w-4 h-4" />}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Aria-live Result Summary */}
        <div
          aria-live="polite"
          className="text-xs text-slate-500 font-medium pt-1 border-t border-slate-100"
        >
          {loading && !data ? (
            'Loading products...'
          ) : totalElements === 0 ? (
            'No products found'
          ) : (
            `Showing ${startCount}-${endCount} of ${totalElements} products`
          )}
        </div>
      </Card>

      {/* Main Content: Error / Loading / Empty / Data Table */}
      {error && !data ? (
        <ErrorState
          message={getErrorMessage(error)}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : loading && !data ? (
        /* Initial Loading Skeleton */
        <Card className="overflow-hidden p-6 space-y-4">
          <div className="space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 py-3">
                <Skeleton className="w-10 h-10 rounded-lg shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48 rounded" />
                  <Skeleton className="h-3 w-28 rounded" />
                </div>
                <Skeleton className="h-4 w-20 rounded hidden md:block" />
                <Skeleton className="h-4 w-16 rounded hidden md:block" />
                <Skeleton className="h-6 w-14 rounded-full hidden md:block" />
                <Skeleton className="h-8 w-24 rounded-xl" />
              </div>
            ))}
          </div>
        </Card>
      ) : totalElements === 0 ? (
        <Card className="p-8">
          <EmptyState
            title="No products found"
            description="Try adjusting your search terms, category, or status filters."
            action={
              isFiltered ? (
                <Button variant="secondary" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div
          className={cn(
            'space-y-4 transition-opacity duration-150',
            loading && 'opacity-60 pointer-events-none'
          )}
        >
          {/* Desktop & Tablet Table (md+) */}
          <div className="hidden md:block">
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <caption className="sr-only">Admin Products List</caption>
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th scope="col" className="py-3.5 pl-6 pr-3 w-14">
                        Image
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Product
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Category
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Price
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Stock
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Status
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Rating
                      </th>
                      <th scope="col" className="py-3.5 px-3">
                        Sold
                      </th>
                      <th scope="col" className="py-3.5 pl-3 pr-6 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.content?.map((product) => {
                      const isInactive = !product.active;
                      const isRestoring = restoringProductId === product.id;

                      return (
                        <tr
                          key={product.id}
                          className={cn(
                            'transition-colors hover:bg-slate-50/60',
                            isInactive && 'opacity-60 bg-slate-50/30'
                          )}
                        >
                          <td className="py-3.5 pl-6 pr-3">
                            <ProductThumbnail
                              src={product.imageUrl}
                              alt={product.name}
                            />
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-medium text-slate-900 line-clamp-1">
                              {product.name}
                            </div>
                            {product.brand && (
                              <div className="text-xs text-slate-500">
                                {product.brand}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-slate-600">
                            {product.categoryName || '—'}
                          </td>
                          <td className="py-3.5 px-3 font-semibold text-slate-900">
                            {formatCurrency(product.price)}
                          </td>
                          <td className="py-3.5 px-3">
                            {product.stock === 0 ? (
                              <Badge variant="danger">0</Badge>
                            ) : product.stock <= 5 ? (
                              <Badge variant="warning">{product.stock}</Badge>
                            ) : (
                              <Badge variant="neutral">{product.stock}</Badge>
                            )}
                          </td>
                          <td className="py-3.5 px-3">
                            {product.active ? (
                              <Badge variant="success">Active</Badge>
                            ) : (
                              <Badge variant="neutral">Inactive</Badge>
                            )}
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <RatingStars
                                rating={product.avgRating || 0}
                                size="sm"
                              />
                              <span className="text-xs text-slate-500">
                                ({product.ratingCount || 0})
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-slate-700 font-medium">
                            {product.purchaseCount || 0}
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <Button
                                to={`/admin/products/${product.id}/edit`}
                                variant="secondary"
                                size="sm"
                                aria-label={`Edit ${product.name}`}
                              >
                                Edit
                              </Button>
                              {product.active ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                  onClick={() => setModalProduct(product)}
                                  aria-label={`Deactivate ${product.name}`}
                                >
                                  Deactivate
                                </Button>
                              ) : (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={isRestoring}
                                  onClick={() => handleRestore(product)}
                                  aria-label={`Restore ${product.name}`}
                                >
                                  Restore
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Mobile Card Layout (<md) */}
          <div className="block md:hidden space-y-3">
            {data?.content?.map((product) => {
              const isInactive = !product.active;
              const isRestoring = restoringProductId === product.id;

              return (
                <Card
                  key={product.id}
                  className={cn(
                    'p-4 space-y-3',
                    isInactive && 'opacity-60 bg-slate-50/50'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <ProductThumbnail
                      src={product.imageUrl}
                      alt={product.name}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900 text-sm line-clamp-2">
                        {product.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {product.brand && `${product.brand} · `}
                        {product.categoryName}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-base">
                          {formatCurrency(product.price)}
                        </span>
                        {product.active ? (
                          <Badge variant="success" size="sm">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">
                            Inactive
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block">Stock</span>
                      {product.stock === 0 ? (
                        <Badge variant="danger" size="sm">
                          0
                        </Badge>
                      ) : product.stock <= 5 ? (
                        <Badge variant="warning" size="sm">
                          {product.stock}
                        </Badge>
                      ) : (
                        <Badge variant="neutral" size="sm">
                          {product.stock}
                        </Badge>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-400 block">Rating</span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <RatingStars
                          rating={product.avgRating || 0}
                          size="sm"
                        />
                        <span className="text-slate-500">
                          ({product.ratingCount || 0})
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Sold</span>
                      <span className="font-semibold text-slate-700 mt-0.5 block">
                        {product.purchaseCount || 0}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <Button
                      to={`/admin/products/${product.id}/edit`}
                      variant="secondary"
                      size="sm"
                      fullWidth
                    >
                      Edit
                    </Button>
                    {product.active ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        fullWidth
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => setModalProduct(product)}
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        loading={isRestoring}
                        onClick={() => handleRestore(product)}
                      >
                        Restore
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="pt-2">
            <Pagination
              page={page - 1}
              totalPages={totalPages}
              onChange={handlePageChange}
            />
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      <Modal
        open={Boolean(modalProduct)}
        onClose={() => !actionLoading && setModalProduct(null)}
        title="Deactivate product"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              disabled={actionLoading}
              onClick={() => setModalProduct(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={actionLoading}
              onClick={handleConfirmDeactivate}
            >
              Deactivate
            </Button>
          </div>
        }
      >
        <p className="text-slate-600 text-sm">
          Deactivate {modalProduct?.name}? Customers will no longer see this
          product and it will disappear from recommendations. You can restore it
          later.
        </p>
      </Modal>
    </div>
  );
}
