import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { Heart, Package, Truck } from 'lucide-react';
import Container from '../components/ui/Container';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import PriceTag from '../components/ui/PriceTag';
import RatingStars from '../components/ui/RatingStars';
import Button from '../components/ui/Button';
import QuantityStepper from '../components/ui/QuantityStepper';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import { useToast } from '../components/ui/Toast';
import ProductRow from '../components/product/ProductRow';
import ReviewList from '../components/product/reviews/ReviewList';
import ReviewForm from '../components/product/reviews/ReviewForm';
import StickyAddBar from '../components/product/StickyAddBar';
import useFetch from '../hooks/useFetch';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useRequireAuth from '../hooks/useRequireAuth';
import useTrackEvent from '../hooks/useTrackEvent';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { getProduct } from '../api/products';
import { getReviews, getMyReview, createReview, updateReview } from '../api/reviews';
import { getSimilar } from '../api/recommendations';
import { formatDate } from '../utils/format';
import cn from '../utils/cn';

export default function ProductDetail() {
  const { id } = useParams();
  const numericId = Number(id);
  const isInvalidId = !id || isNaN(numericId);

  const location = useLocation();
  const toast = useToast();
  const requireAuth = useRequireAuth();
  const { isAuthenticated } = useAuth();
  const { cart, addToCart } = useCart();
  const { isWishlisted, toggle: toggleWishlist } = useWishlist();
  const track = useTrackEvent();
  const trackedIdRef = useRef(null);

  const mainAddBtnRef = useRef(null);
  const [imgError, setImgError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewsPage, setReviewsPage] = useState(0);
  const [hasMoreReviews, setHasMoreReviews] = useState(false);
  const [loadingReviews, setLoadingReviews] = useState(!isInvalidId);
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState(null);

  // Current user's review state
  const [userReview, setUserReview] = useState(null);
  const myReview = isAuthenticated ? userReview : null;
  const [isEditingReview, setIsEditingReview] = useState(false);

  // Similar products state
  const [similarProducts, setSimilarProducts] = useState([]);
  const [loadingSimilar, setLoadingSimilar] = useState(!isInvalidId);

  // Fetch product data
  const {
    data: product,
    error: productError,
    loading: loadingProduct,
    reload: reloadProduct,
  } = useFetch(() => getProduct(numericId), [numericId], {
    enabled: !isInvalidId,
  });

  // Set document title
  useDocumentTitle(product?.name);

  // Track product view (fire-and-forget, exactly once per product per visit)
  useEffect(() => {
    if (product?.id && trackedIdRef.current !== product.id) {
      trackedIdRef.current = product.id;
      try {
        track(product.id, 'VIEW');
      } catch {
        // fire-and-forget
      }
    }
  }, [product?.id, track]);

  // Refresh reviews page 0
  const fetchInitialReviews = useCallback(async () => {
    if (isInvalidId) return;
    setLoadingReviews(true);
    setReviewsError(null);
    try {
      const data = await getReviews(numericId, 0, 5);
      const items = data?.content || [];
      setReviews(items);
      setReviewsPage(0);
      setHasMoreReviews(data ? data.page + 1 < data.totalPages : false);
    } catch {
      setReviewsError('Failed to load reviews.');
    } finally {
      setLoadingReviews(false);
    }
  }, [numericId, isInvalidId]);

  // Load more reviews (append next page)
  const handleLoadMoreReviews = async () => {
    if (loadingMoreReviews || !hasMoreReviews) return;
    setLoadingMoreReviews(true);
    try {
      const nextPage = reviewsPage + 1;
      const data = await getReviews(numericId, nextPage, 5);
      const items = data?.content || [];
      setReviews((prev) => [...prev, ...items]);
      setReviewsPage(nextPage);
      setHasMoreReviews(data ? data.page + 1 < data.totalPages : false);
    } catch {
      toast.error('Failed to load more reviews.');
    } finally {
      setLoadingMoreReviews(false);
    }
  };

  // Fetch current user's review
  const fetchMyReview = useCallback(async () => {
    if (!isAuthenticated || isInvalidId) {
      setUserReview(null);
      return;
    }
    try {
      const review = await getMyReview(numericId);
      setUserReview(review);
    } catch {
      // Non-blocking
    }
  }, [isAuthenticated, numericId, isInvalidId]);

  useEffect(() => {
    if (isInvalidId) return;
    let active = true;

    getReviews(numericId, 0, 5)
      .then((data) => {
        if (!active) return;
        const items = data?.content || [];
        setReviews(items);
        setReviewsPage(0);
        setHasMoreReviews(data ? data.page + 1 < data.totalPages : false);
        setLoadingReviews(false);
      })
      .catch(() => {
        if (!active) return;
        setReviewsError('Failed to load reviews.');
        setLoadingReviews(false);
      });

    if (isAuthenticated) {
      getMyReview(numericId)
        .then((review) => {
          if (active) setUserReview(review);
        })
        .catch(() => {});
    }

    getSimilar(numericId, 8)
      .then((data) => {
        if (active) {
          setSimilarProducts(Array.isArray(data) ? data : []);
          setLoadingSimilar(false);
        }
      })
      .catch(() => {
        if (active) {
          setSimilarProducts([]);
          setLoadingSimilar(false);
        }
      });

    return () => {
      active = false;
    };
  }, [numericId, isInvalidId, isAuthenticated]);

  // Non-numeric ID check
  if (isInvalidId) {
    return (
      <Container className="py-16">
        <EmptyState
          title="Product not found"
          description="The product you are looking for does not exist or has an invalid ID."
          action={
            <Link to="/products">
              <Button>Browse products</Button>
            </Link>
          }
        />
      </Container>
    );
  }

  // Initial loading skeleton shaped like the final layout
  if (loadingProduct) {
    return (
      <Container className="py-8">
        {/* Breadcrumb skeleton */}
        <div className="h-4 w-48 bg-slate-200 rounded animate-pulse mb-6" />

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Image skeleton */}
          <div className="aspect-square w-full rounded-2xl bg-slate-200 animate-pulse" />

          {/* Details skeleton */}
          <div className="space-y-4">
            <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
            <div className="h-8 w-3/4 bg-slate-200 rounded animate-pulse" />
            <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
            <div className="h-8 w-28 bg-slate-200 rounded animate-pulse pt-2" />
            <div className="h-4 w-32 bg-slate-200 rounded animate-pulse" />
            <div className="h-10 w-44 bg-slate-200 rounded animate-pulse pt-4" />
            <div className="h-12 w-full bg-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>

        {/* Description skeleton */}
        <div className="mt-12 pt-8 border-t border-slate-100 space-y-3">
          <div className="h-6 w-32 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-5/6 bg-slate-200 rounded animate-pulse" />
        </div>
      </Container>
    );
  }

  // 404 or other errors
  if (productError) {
    if (productError.response?.status === 404) {
      return (
        <Container className="py-16">
          <EmptyState
            title="Product not found"
            description="The product you are looking for does not exist or has been removed."
            action={
              <Link to="/products">
                <Button>Browse products</Button>
              </Link>
            }
          />
        </Container>
      );
    }

    return (
      <Container className="py-16">
        <ErrorState
          message="Failed to load product details."
          onRetry={reloadProduct}
        />
      </Container>
    );
  }

  if (!product) return null;

  // Stock & cart quantity calculations
  const cartItem = cart?.items?.find(
    (item) => item.product?.id === numericId || item.productId === numericId
  );
  const cartQuantity = cartItem?.quantity || 0;
  const stock = product.stock || 0;
  const remaining = Math.max(0, stock - cartQuantity);

  let buttonText = 'Add to cart';
  let isAddDisabled = false;
  let isStepperDisabled = false;

  if (stock === 0) {
    buttonText = 'Out of stock';
    isAddDisabled = true;
    isStepperDisabled = true;
  } else if (remaining === 0) {
    buttonText = 'Maximum quantity in cart';
    isAddDisabled = true;
    isStepperDisabled = true;
  }

  const effectiveMaxQuantity = Math.max(1, remaining);
  const wishlisted = isWishlisted(numericId);

  const handleToggleWishlist = () => {
    requireAuth(
      () => toggleWishlist(numericId),
      'Please log in to save items to your wishlist.'
    );
  };

  const handleAddToCart = () => {
    requireAuth(async () => {
      setIsAdding(true);
      try {
        await addToCart(numericId, quantity);
        toast.success(`Added ${product.name} to cart`);
        setQuantity(1);
      } finally {
        setIsAdding(false);
      }
    }, 'Please log in to add items to your cart.');
  };

  const handleCreateReview = async ({ rating, comment }) => {
    try {
      await createReview(numericId, { rating, comment });
      toast.success('Review submitted successfully');
      reloadProduct();
      fetchInitialReviews();
      fetchMyReview();
    } catch (err) {
      if (err?.response?.status === 409) {
        toast.info('You have already reviewed this product.');
        fetchMyReview();
      } else {
        throw err;
      }
    }
  };

  const handleUpdateReview = async ({ rating, comment }) => {
    if (!myReview?.id) return;
    await updateReview(myReview.id, { rating, comment });
    toast.success('Review updated successfully');
    setIsEditingReview(false);
    reloadProduct();
    fetchInitialReviews();
    fetchMyReview();
  };

  const breadcrumbs = [
    { label: 'Home', to: '/' },
    {
      label: product.categoryName || 'Products',
      to: product.categoryId
        ? `/products?categoryId=${product.categoryId}`
        : '/products',
    },
    { label: product.name },
  ];

  return (
    <Container className="py-6 sm:py-8">
      {/* Breadcrumbs */}
      <Breadcrumbs items={breadcrumbs} className="mb-6" />

      {/* Main product display grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
        {/* Left: Large square image with hover zoom & wishlist heart button */}
        <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 group">
          {!product.imageUrl || imgError ? (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400">
              <Package className="w-16 h-16 text-slate-300 mb-2" />
              <span className="text-sm text-slate-400">No image available</span>
            </div>
          ) : (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              onError={() => setImgError(true)}
              className={cn(
                'w-full h-full object-cover transition-transform duration-300 group-hover:scale-105',
                stock === 0 && 'grayscale-30'
              )}
            />
          )}

          {/* Out of Stock overlay if zero stock */}
          {stock === 0 && (
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-2xs flex items-center justify-center">
              <span className="px-4 py-1.5 rounded-xl bg-black/75 text-white text-sm font-semibold uppercase tracking-wider">
                Out of stock
              </span>
            </div>
          )}

          {/* Heart button overlay (top-right) */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-pressed={wishlisted}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className={cn(
              'absolute top-4 right-4 p-2.5 rounded-full backdrop-blur-xs transition-colors shadow-xs z-10',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
              wishlisted
                ? 'bg-red-50 text-red-600 hover:bg-red-100'
                : 'bg-white/90 text-slate-500 hover:text-slate-800 hover:bg-white'
            )}
          >
            <Heart
              className={cn(
                'w-5 h-5 transition-transform duration-150',
                wishlisted && 'fill-current scale-110'
              )}
            />
          </button>
        </div>

        {/* Right: Product details column */}
        <div className="flex flex-col space-y-5">
          {/* Category chip & brand */}
          <div className="flex items-center gap-2 flex-wrap">
            {product.categoryName && (
              <Link
                to={`/products?categoryId=${product.categoryId}`}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
              >
                {product.categoryName}
              </Link>
            )}
            {product.brand && (
              <span className="text-xs font-medium text-slate-500">
                by <span className="text-slate-800 font-semibold">{product.brand}</span>
              </span>
            )}
          </div>

          {/* Product Title (h1) */}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {product.name}
          </h1>

          {/* Rating stars & review scroll */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg p-0.5"
              aria-label={`${product.avgRating ? Number(product.avgRating).toFixed(1) : '0'} out of 5 stars based on ${product.ratingCount || 0} ratings. Click to view reviews.`}
            >
              <RatingStars
                value={product.avgRating ? Number(product.avgRating) : 0}
                size="md"
              />
              <span className="text-sm font-semibold text-indigo-600 group-hover:text-indigo-700 underline-offset-4 group-hover:underline">
                {product.avgRating ? Number(product.avgRating).toFixed(1) : '0.0'}{' '}
                <span className="font-normal text-slate-500">
                  ({product.ratingCount || 0} {product.ratingCount === 1 ? 'rating' : 'ratings'})
                </span>
              </span>
            </button>
          </div>

          {/* Large PriceTag */}
          <div className="pt-1">
            <PriceTag value={product.price} size="lg" />
          </div>

          {/* Stock line */}
          <div>
            {stock === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600">
                <span className="w-2 h-2 rounded-full bg-red-600" aria-hidden="true" />
                Out of stock
              </span>
            ) : stock <= 5 ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600">
                <span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse" aria-hidden="true" />
                Only {stock} left
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
                <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
                In stock
              </span>
            )}
          </div>

          {/* Free delivery note */}
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5">
            <Truck className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
            <span>Free delivery on orders above ₹499</span>
          </div>

          {/* Quantity Stepper & Add to Cart */}
          <div className="pt-2 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-700">Quantity:</span>
              <QuantityStepper
                value={quantity}
                min={1}
                max={effectiveMaxQuantity}
                disabled={isStepperDisabled}
                onChange={(val) => setQuantity(val)}
              />
            </div>

            {cartQuantity > 0 && (
              <p className="text-xs text-slate-500">
                You already have {cartQuantity} in your cart
              </p>
            )}

            <div className="flex items-center gap-3 pt-1">
              <div ref={mainAddBtnRef} className="flex-1">
                <Button
                  onClick={handleAddToCart}
                  disabled={isAddDisabled}
                  loading={isAdding}
                  size="lg"
                  className="w-full text-base font-semibold shadow-xs"
                >
                  {buttonText}
                </Button>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={handleToggleWishlist}
                aria-pressed={wishlisted}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className="shrink-0 flex items-center gap-2 px-4"
              >
                <Heart
                  className={cn(
                    'w-5 h-5 transition-transform duration-150',
                    wishlisted ? 'fill-red-500 text-red-500' : 'text-slate-600'
                  )}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">
                  {wishlisted ? 'Saved' : 'Add to wishlist'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Description & Details Specs section */}
      <div className="mt-12 pt-8 border-t border-slate-200">
        <h2 className="text-lg font-bold text-slate-900 mb-3">Description</h2>
        <p className="text-slate-600 leading-relaxed whitespace-pre-line text-sm sm:text-base max-w-4xl">
          {product.description}
        </p>

        {/* Small Specs Table */}
        <div className="mt-8 pt-6 border-t border-slate-100 max-w-xl">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Product Details
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
            <div className="flex justify-between sm:justify-start sm:gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500 font-medium">Brand</dt>
              <dd className="text-slate-900 font-semibold">{product.brand || '—'}</dd>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500 font-medium">Category</dt>
              <dd className="text-slate-900 font-semibold">{product.categoryName || '—'}</dd>
            </div>
            <div className="flex justify-between sm:justify-start sm:gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500 font-medium">Added on</dt>
              <dd className="text-slate-900 font-semibold">{formatDate(product.createdAt) || '—'}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Reviews section */}
      <section id="reviews" className="mt-14 pt-10 border-t border-slate-200" aria-label="Customer Reviews">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Customer Reviews
            </h2>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-3xl font-extrabold text-slate-900">
                {product.avgRating ? Number(product.avgRating).toFixed(1) : '0.0'}
              </span>
              <div>
                <RatingStars
                  value={product.avgRating ? Number(product.avgRating) : 0}
                  size="md"
                />
                <p className="text-xs text-slate-500 mt-0.5">
                  based on {product.ratingCount || 0} {product.ratingCount === 1 ? 'rating' : 'ratings'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews content area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
          {/* Reviews list */}
          <div className="lg:col-span-7 space-y-6">
            <ReviewList
              reviews={reviews}
              loading={loadingReviews}
              hasMore={hasMoreReviews}
              onLoadMore={handleLoadMoreReviews}
              loadingMore={loadingMoreReviews}
              error={reviewsError}
              onRetry={fetchInitialReviews}
            />
          </div>

          {/* User Review or Review Form (Guest / User with review / User without review) */}
          <div className="lg:col-span-5">
            {!isAuthenticated ? (
              <div className="p-6 bg-slate-50/70 border border-slate-200/80 rounded-2xl text-center space-y-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Have you used this product?
                </h3>
                <p className="text-xs text-slate-500">
                  Log in to write a review and share your thoughts with other customers.
                </p>
                <div className="pt-2">
                  <Link
                    to="/login"
                    state={{
                      from: {
                        pathname: location.pathname,
                        search: location.search,
                      },
                    }}
                  >
                    <Button variant="secondary">Log in to write a review</Button>
                  </Link>
                </div>
              </div>
            ) : myReview && !isEditingReview ? (
              <div className="p-6 bg-indigo-50/40 border border-indigo-100 rounded-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-100/60 px-2.5 py-1 rounded-md">
                    Your review
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsEditingReview(true)}
                  >
                    Edit
                  </Button>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <RatingStars value={myReview.rating} size="sm" />
                  <span className="text-xs text-slate-400">
                    {formatDate(myReview.createdAt)}
                  </span>
                </div>

                {myReview.comment && (
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pt-1">
                    {myReview.comment}
                  </p>
                )}
              </div>
            ) : myReview && isEditingReview ? (
              <ReviewForm
                isEditing
                initialRating={myReview.rating}
                initialComment={myReview.comment || ''}
                onSubmit={handleUpdateReview}
                onCancel={() => setIsEditingReview(false)}
              />
            ) : (
              <ReviewForm
                onSubmit={handleCreateReview}
              />
            )}
          </div>
        </div>
      </section>

      {/* Similar products row */}
      <ProductRow
        title="You might also like"
        products={similarProducts}
        loading={loadingSimilar}
        className="mt-14 pt-8 border-t border-slate-200"
      />

      {/* Sticky Mobile Add to Cart Bar */}
      <StickyAddBar
        product={product}
        onAddToCart={handleAddToCart}
        isAdding={isAdding}
        disabled={isAddDisabled}
        buttonText={buttonText}
        targetRef={mainAddBtnRef}
      />
    </Container>
  );
}
