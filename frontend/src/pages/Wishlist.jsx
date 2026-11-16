import React from 'react';
import { Heart } from 'lucide-react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useFetch from '../hooks/useFetch';
import { getWishlist } from '../api/wishlist';
import { useWishlist } from '../context/WishlistContext';
import { getErrorMessage } from '../utils/errors';
import { pluralize } from '../utils/format';
import Container from '../components/ui/Container';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Button from '../components/ui/Button';
import ProductCard from '../components/product/ProductCard';
import ProductCardSkeleton from '../components/ui/ProductCardSkeleton';

export default function Wishlist() {
  useDocumentTitle('My wishlist');
  const { isWishlisted } = useWishlist();

  const { data: products, loading, error, reload } = useFetch(getWishlist);

  // Filter items using WishlistContext state to reflect un-hearting immediately
  const items = (products || []).filter((product) => isWishlisted(product.id));

  return (
    <Container className="py-8 space-y-6">
      <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-slate-100">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          My wishlist
        </h1>
        {!loading && !error && items.length > 0 && (
          <p className="text-sm font-medium text-slate-500">
            {pluralize(items.length, 'item')}
          </p>
        )}
      </div>

      {loading && (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
          aria-busy="true"
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <ProductCardSkeleton key={n} />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="py-12">
          <ErrorState message={getErrorMessage(error)} onRetry={reload} />
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="py-12">
          <EmptyState
            icon={<Heart className="w-7 h-7 text-indigo-600" aria-hidden="true" />}
            title="Your wishlist is empty"
            description="Save items you like to your wishlist so you can find them easily later."
            action={
              <Button to="/products" variant="primary">
                Browse products
              </Button>
            }
          />
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </Container>
  );
}
