import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Package, ArrowLeft, CreditCard, MapPin } from 'lucide-react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getOrder, cancelOrder } from '../api/orders';
import { formatCurrency, formatDateTime, paymentLabel } from '../utils/format';
import { getErrorMessage } from '../utils/errors';
import { useToast } from '../components/ui/Toast';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import OrderStatusBadge from '../components/order/OrderStatusBadge';
import OrderTimeline from '../components/order/OrderTimeline';

export default function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();

  const isNumericId = /^\d+$/.test(id || '');

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(isNumericId);
  const [notFound, setNotFound] = useState(!isNumericId);
  const [error, setError] = useState(null);

  // Cancel modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useDocumentTitle(order ? `Order #${order.id}` : 'Order details');

  useEffect(() => {
    if (!isNumericId) return;
    let active = true;

    getOrder(id)
      .then((data) => {
        if (!active) return;
        setOrder(data);
        setError(null);
        setNotFound(false);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        const status = err?.response?.status;
        if (status === 404) {
          setNotFound(true);
        } else {
          setError(getErrorMessage(err));
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isNumericId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    getOrder(id)
      .then((data) => {
        setOrder(data);
        setNotFound(false);
      })
      .catch((err) => {
        const status = err?.response?.status;
        if (status === 404) {
          setNotFound(true);
        } else {
          setError(getErrorMessage(err));
        }
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleConfirmCancel = async () => {
    if (cancelling) return;
    setCancelling(true);

    try {
      const updated = await cancelOrder(order.id);
      setOrder(updated || { ...order, status: 'CANCELLED' });
      toast.success('Order cancelled');
      setIsCancelModalOpen(false);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        toast.error(getErrorMessage(err));
        setIsCancelModalOpen(false);
        try {
          const fresh = await getOrder(id);
          setOrder(fresh);
        } catch {
          // ignore error fetching latest order
        }
      } else {
        toast.error(getErrorMessage(err));
      }
    } finally {
      setCancelling(false);
    }
  };

  if (notFound) {
    return (
      <Container className="py-16 max-w-xl mx-auto">
        <EmptyState
          title="Order not found"
          description="We couldn't find the order you are looking for."
          action={
            <Button to="/orders" variant="primary">
              View all orders
            </Button>
          }
        />
      </Container>
    );
  }

  if (loading && !order) {
    return (
      <Container className="py-8 space-y-6" aria-busy="true">
        <Skeleton className="h-6 w-32 rounded" />
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48 rounded-xl" />
            <Skeleton className="h-4 w-36 rounded" />
          </div>
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
        <Skeleton className="h-20 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
          <div className="lg:col-span-4">
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        </div>
      </Container>
    );
  }

  if (error && !order) {
    return (
      <Container className="py-16 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={handleRetry} />
      </Container>
    );
  }

  if (!order) return null;

  const isPlaced = order.status?.toUpperCase() === 'PLACED';

  return (
    <Container className="py-8 space-y-6">
      {/* Back button */}
      <div>
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors duration-150"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to orders</span>
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Order #{order.id}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-sm text-slate-500">
            Placed on {formatDateTime(order.createdAt)}
          </p>
        </div>

        {isPlaced && (
          <div>
            <Button
              variant="danger"
              size="md"
              onClick={() => setIsCancelModalOpen(true)}
            >
              Cancel order
            </Button>
          </div>
        )}
      </div>

      {/* Timeline */}
      <OrderTimeline status={order.status} />

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Items and Shipping */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {/* Items Card */}
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-4">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Items ({order.items?.length || 0})
            </h2>

            <div className="divide-y divide-slate-100">
              {order.items?.map((item, idx) => (
                <div
                  key={item.productId || idx}
                  className="py-4 first:pt-0 last:pb-0 flex items-center gap-4"
                >
                  <Link
                    to={`/products/${item.productId}`}
                    className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center group"
                    aria-label={item.name}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const fallback = e.currentTarget.nextElementSibling;
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <div
                      className={item.imageUrl ? 'hidden' : 'flex'}
                      aria-hidden="true"
                    >
                      <Package className="w-6 h-6 text-slate-300" />
                    </div>
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/products/${item.productId}`}
                      className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors text-sm truncate block"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-slate-500 mt-1">
                      Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-bold text-slate-900 text-sm">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Shipping Card */}
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-indigo-600" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                Shipping details
              </h2>
            </div>
            <div className="text-sm space-y-1 pt-1 text-slate-700">
              <p className="font-semibold text-slate-900">
                {order.shippingName}
                {order.shippingPhone ? (
                  <span className="font-normal text-slate-500 ml-2">
                    ({order.shippingPhone})
                  </span>
                ) : null}
              </p>
              <p className="text-slate-600 leading-relaxed">
                {order.shippingAddress}
              </p>
            </div>
          </Card>
        </div>

        {/* Right Column: Price Summary & Payment */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-4">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Order summary
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center text-slate-600">
                <span>Subtotal</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>

              <div className="flex justify-between items-center text-slate-600">
                <span>Delivery</span>
                <span className="font-medium text-emerald-600">Free</span>
              </div>

              <div className="border-t border-slate-100 pt-3 flex justify-between items-baseline">
                <span className="text-base font-bold text-slate-900">Total</span>
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-sm text-slate-600">
              <span>Payment method</span>
              <div className="flex items-center gap-1.5 font-medium text-slate-900">
                <CreditCard className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>{paymentLabel(order.paymentMethod)}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Cancel Order Modal */}
      <Modal
        open={isCancelModalOpen}
        onClose={() => !cancelling && setIsCancelModalOpen(false)}
        title="Cancel this order?"
        footer={
          <div className="flex gap-3 justify-end">
            <Button
              variant="secondary"
              disabled={cancelling}
              onClick={() => setIsCancelModalOpen(false)}
            >
              Keep order
            </Button>
            <Button
              variant="danger"
              loading={cancelling}
              disabled={cancelling}
              onClick={handleConfirmCancel}
            >
              Cancel order
            </Button>
          </div>
        }
      >
        <p className="text-sm text-slate-600 leading-relaxed">
          Items will go back into stock. Are you sure you want to cancel this order?
        </p>
      </Modal>
    </Container>
  );
}
