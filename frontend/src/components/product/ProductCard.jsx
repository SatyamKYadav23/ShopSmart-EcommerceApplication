import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Sparkles, Package, ShoppingCart } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import PriceTag from '../ui/PriceTag';
import RatingStars from '../ui/RatingStars';
import Badge from '../ui/Badge';
import StockBadge from './StockBadge';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../ui/Toast';
import useRequireAuth from '../../hooks/useRequireAuth';
import cn from '../../utils/cn';

export default function ProductCard({
  product,
  reason: propReason,
  eager = false,
}) {
  const [imgError, setImgError] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const { isWishlisted, toggle } = useWishlist();
  const { addToCart } = useCart();
  const toast = useToast();
  const requireAuth = useRequireAuth();

  if (!product) return null;

  const reason = propReason || product.reason;
  const wishlisted = isWishlisted(product.id);
  const isOutOfStock = product.stock === 0;

  const handleToggleWishlist = () => {
    requireAuth(
      () => toggle(product.id),
      'Please log in to save items to your wishlist.'
    );
  };

  const handleAddToCart = () => {
    requireAuth(async () => {
      setIsAdding(true);
      try {
        await addToCart(product.id, 1);
        toast.success(`Added ${product.name} to cart`);
      } finally {
        setIsAdding(false);
      }
    }, 'Please log in to add items to your cart.');
  };

  return (
    <Card className="group relative flex flex-col h-full bg-white border border-slate-100 rounded-2xl overflow-hidden hover:shadow-md transition-all duration-200">
      {/* Top Image Container */}
      <div className="relative aspect-square w-full overflow-hidden bg-slate-50">
        <Link
          to={`/products/${product.id}`}
          className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-label={product.name}
        >
          {!product.imageUrl || imgError ? (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400">
              <Package className="w-10 h-10 text-slate-300 mb-1" />
              <span className="text-xs text-slate-400">No image</span>
            </div>
          ) : (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading={eager ? 'eager' : 'lazy'}
              fetchPriority={eager ? 'high' : undefined}
              onError={() => setImgError(true)}
              className={cn(
                'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300',
                isOutOfStock && 'grayscale-30'
              )}
            />
          )}

          {/* Out of Stock Dim Overlay */}
          {isOutOfStock && (
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center">
              <span className="px-3 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold uppercase tracking-wider">
                Out of stock
              </span>
            </div>
          )}
        </Link>

        {/* Wishlist Button (absolute top-right, NOT inside link) */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-pressed={wishlisted}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={cn(
            'absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-xs transition-colors shadow-xs z-10',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
            wishlisted
              ? 'bg-red-50 text-red-600 hover:bg-red-100'
              : 'bg-white/90 text-slate-500 hover:text-slate-800 hover:bg-white'
          )}
        >
          <Heart
            className={cn('w-4 h-4', wishlisted && 'fill-red-600 text-red-600')}
          />
        </button>
      </div>

      {/* Card Details Body */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-1.5">
          {/* Category Chip & Stock Badge */}
          <div className="flex items-center justify-between gap-2">
            {product.categoryName && (
              <Badge variant="neutral" size="sm">
                {product.categoryName}
              </Badge>
            )}
            <StockBadge stock={product.stock} />
          </div>

          {/* Product Name Link */}
          <h3 className="font-semibold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug line-clamp-2">
            <Link
              to={`/products/${product.id}`}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
            >
              {product.name}
            </Link>
          </h3>

          {/* Optional reason tag */}
          {reason && (
            <p className="text-xs text-slate-500 flex items-center gap-1.5 leading-tight pt-0.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{reason}</span>
            </p>
          )}

          {/* Rating */}
          <div className="pt-0.5">
            {product.ratingCount > 0 ? (
              <RatingStars
                value={product.ratingAvg ?? product.avgRating ?? 0}
                count={product.ratingCount}
                size="sm"
              />
            ) : (
              <span className="text-xs text-slate-400">No ratings yet</span>
            )}
          </div>
        </div>

        {/* Price & Add to Cart Action */}
        <div className="pt-2 space-y-3">
          <div className="flex items-baseline justify-between">
            <PriceTag value={product.price} originalPrice={product.originalPrice} />
          </div>

          {/* Add to Cart button */}
          <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
            <Button
              type="button"
              variant="primary"
              size="sm"
              fullWidth
              disabled={isOutOfStock || isAdding}
              loading={isAdding}
              onClick={handleAddToCart}
              leftIcon={<ShoppingCart className="w-3.5 h-3.5" />}
            >
              {isOutOfStock ? 'Out of stock' : 'Add to cart'}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
