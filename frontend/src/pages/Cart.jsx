import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ShieldCheck, RotateCcw } from 'lucide-react';
import Container from '../components/ui/Container';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import CartLine from '../components/cart/CartLine';
import OrderSummary from '../components/cart/OrderSummary';
import { useCart } from '../context/CartContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { pluralize } from '../utils/format';
import cn from '../utils/cn';

export default function Cart() {
  useDocumentTitle('Your cart');

  const {
    cart,
    loading,
    error,
    refreshCart,
    updateItem,
    removeItem,
    emptyCart,
  } = useCart();

  const toast = useToast();
  const [pendingItemIds, setPendingItemIds] = useState(new Set());
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    refreshCart().catch(() => {});
  }, [refreshCart]);

  const items = cart?.items || [];
  const itemCount = cart?.itemCount || 0;
  const subtotal = cart?.subtotal || 0;

  // Check if any line has quantity exceeding available stock
  const hasInvalidLine = items.some(
    (item) => item.quantity > (item.product?.stock ?? 0)
  );

  const handleQuantityChange = async (itemId, newQuantity) => {
    setPendingItemIds((prev) => new Set(prev).add(itemId));
    try {
      await updateItem(itemId, newQuantity);
    } catch {
      // updateItem handles and displays error toast
    } finally {
      setPendingItemIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const handleRemoveItem = async (itemId) => {
    const item = items.find((i) => i.id === itemId);
    try {
      await removeItem(itemId);
      toast.success(`Removed ${item?.product?.name || 'item'} from cart`);
    } catch {
      // error toast handled by context
    }
  };

  const handleConfirmClear = async () => {
    setIsClearing(true);
    try {
      await emptyCart();
      setIsClearModalOpen(false);
    } catch {
      // error toast handled by context
    } finally {
      setIsClearing(false);
    }
  };

  // 1. Initial loading skeleton
  if (loading && items.length === 0) {
    return (
      <Container className="py-8">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="p-5 bg-white rounded-2xl border border-slate-100 animate-pulse flex gap-4 items-center"
              >
                <div className="w-20 h-20 bg-slate-200 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                  <div className="h-5 w-48 bg-slate-200 rounded" />
                  <div className="h-4 w-20 bg-slate-200 rounded" />
                </div>
                <div className="h-8 w-24 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-4">
            <div className="p-6 bg-white rounded-2xl border border-slate-100 animate-pulse space-y-4">
              <div className="h-6 w-36 bg-slate-200 rounded" />
              <div className="space-y-2 pt-2">
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-6 w-full bg-slate-200 rounded" />
              </div>
              <div className="h-12 w-full bg-slate-200 rounded-xl" />
            </div>
          </div>
        </div>
      </Container>
    );
  }

  // 2. Failed load with no data
  if (!loading && error && items.length === 0) {
    return (
      <Container className="py-16">
        <ErrorState message={error} onRetry={() => refreshCart().catch(() => {})} />
      </Container>
    );
  }

  // 3. Empty cart
  if (!loading && items.length === 0) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={<ShoppingBag className="w-7 h-7" aria-hidden="true" />}
          title="Your cart is empty"
          description="Looks like you haven't added anything to your cart yet."
          action={
            <Link to="/products">
              <Button>Start shopping</Button>
            </Link>
          }
        />
      </Container>
    );
  }

  return (
    <Container className="py-6 sm:py-8">
      {/* Heading with item count */}
      <div className="flex items-baseline justify-between mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Shopping cart{' '}
          <span className="text-base sm:text-lg font-normal text-slate-500">
            ({pluralize(itemCount, 'item')})
          </span>
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: List of CartLines */}
        <div className="lg:col-span-8 space-y-4">
          <div className="space-y-4">
            {items.map((item) => (
              <CartLine
                key={item.id}
                item={item}
                onQuantityChange={handleQuantityChange}
                onRemove={handleRemoveItem}
                pending={pendingItemIds.has(item.id)}
              />
            ))}
          </div>

          {/* Clear cart action */}
          <div className="flex justify-between items-center pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsClearModalOpen(true)}
              className="text-slate-500 hover:text-red-600 hover:bg-red-50 text-xs sm:text-sm"
            >
              Clear cart
            </Button>
          </div>
        </div>

        {/* Right Column: Sticky Order Summary */}
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-24">
            <OrderSummary
              items={items}
              subtotal={subtotal}
              itemCount={itemCount}
            >
              {hasInvalidLine && (
                <p className="text-xs text-red-600 font-medium" role="alert">
                  Please reduce the quantity of items marked with stock warnings before proceeding to checkout.
                </p>
              )}

              <Link
                to={hasInvalidLine ? '#' : '/checkout'}
                aria-disabled={hasInvalidLine}
                className={cn('block', hasInvalidLine && 'pointer-events-none')}
              >
                <Button
                  size="lg"
                  fullWidth
                  disabled={hasInvalidLine}
                  className="text-base font-semibold shadow-xs"
                >
                  Proceed to checkout
                </Button>
              </Link>

              <div className="text-center pt-1">
                <Link
                  to="/products"
                  className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition-colors inline-block"
                >
                  Continue shopping
                </Link>
              </div>

              {/* Reassurance notes */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-slate-500">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck
                    className="w-4 h-4 text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Secure 256-bit encrypted checkout</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <RotateCcw
                    className="w-4 h-4 text-indigo-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Easy cancellations & verified returns</span>
                </div>
              </div>
            </OrderSummary>
          </div>
        </div>
      </div>

      {/* Confirmation modal for Clear Cart */}
      <Modal
        open={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        title="Clear cart"
        footer={
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={() => setIsClearModalOpen(false)}
              disabled={isClearing}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmClear}
              loading={isClearing}
            >
              Clear cart
            </Button>
          </div>
        }
      >
        <p className="text-sm text-slate-600">
          Remove all items from your cart?
        </p>
      </Modal>
    </Container>
  );
}
