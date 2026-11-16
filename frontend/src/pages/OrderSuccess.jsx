import React, { useState, useEffect } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { Check, Package, CreditCard, MapPin, ArrowRight } from 'lucide-react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getOrder } from '../api/orders';
import { formatCurrency, paymentLabel } from '../utils/format';
import { getErrorMessage } from '../utils/errors';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import OrderStatusBadge from '../components/order/OrderStatusBadge';

export default function OrderSuccess() {
  useDocumentTitle('Order placed');
  const { id } = useParams();
  const location = useLocation();

  const isNumericId = /^\d+$/.test(id || '');

  // Instant render from navigation state if available
  const navOrder = location.state?.order;
  const initialOrder =
    navOrder && String(navOrder.id) === String(id) ? navOrder : null;

  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(!initialOrder && isNumericId);
  const [notFound, setNotFound] = useState(!isNumericId);
  const [error, setError] = useState(null);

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
      <Container className="py-12 max-w-2xl mx-auto space-y-8" aria-busy="true">
        <div className="flex flex-col items-center text-center space-y-3">
          <Skeleton className="w-16 h-16 sm:w-20 sm:h-20 rounded-full" />
          <Skeleton className="h-8 w-64 rounded-xl" />
          <Skeleton className="h-5 w-40 rounded" />
        </div>

        <Card className="p-6 space-y-6 rounded-2xl border border-slate-100">
          <Skeleton className="h-6 w-32 rounded" />
          <div className="space-y-4">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <Skeleton className="h-5 w-48 rounded" />
            <Skeleton className="h-5 w-36 rounded" />
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Skeleton className="h-11 w-36 rounded-xl" />
          <Skeleton className="h-11 w-44 rounded-xl" />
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

  return (
    <Container className="py-12 max-w-2xl mx-auto">
      {/* Success Banner & Animated Check */}
      <div className="text-center mb-8">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4 animate-bounce motion-reduce:animate-none shadow-sm">
          <Check className="w-8 h-8 sm:w-10 sm:h-10 text-emerald-600 stroke-[3]" aria-hidden="true" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Thank you! Your order is placed.
        </h1>

        <div className="flex items-center justify-center gap-2.5 mt-2.5 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">Order #{order.id}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <OrderStatusBadge status={order.status} />
        </div>
      </div>

      {/* Order Details Card */}
      <Card className="p-6 sm:p-8 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-6">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight mb-4">
            Order items ({order.items?.length || 0})
          </h2>

          <div className="divide-y divide-slate-100">
            {order.items?.map((item, idx) => (
              <div
                key={item.productId || idx}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center gap-4"
              >
                <div className="w-14 h-14 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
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
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate text-sm">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-semibold text-slate-900 text-sm">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pricing & Payment Info */}
        <div className="pt-4 border-t border-slate-100 space-y-3 text-sm">
          <div className="flex justify-between items-center text-slate-600">
            <span>Payment method</span>
            <div className="flex items-center gap-1.5 font-medium text-slate-900">
              <CreditCard className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{paymentLabel(order.paymentMethod)}</span>
            </div>
          </div>

          <div className="flex justify-between items-center text-slate-600">
            <span>Delivery</span>
            <span className="font-medium text-emerald-600">Free</span>
          </div>

          <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
            <span className="text-base font-bold text-slate-900">Total amount</span>
            <span className="text-xl font-extrabold text-slate-900 tabular-nums">
              {formatCurrency(order.totalAmount)}
            </span>
          </div>
        </div>

        {/* Shipping Destination */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-slate-900">
                {order.shippingName}
                {order.shippingPhone ? (
                  <span className="font-normal text-slate-500 ml-2">
                    ({order.shippingPhone})
                  </span>
                ) : null}
              </p>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                {order.shippingAddress}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Action Buttons */}
      <div className="mt-8 flex flex-col-reverse sm:flex-row gap-4 items-center justify-center">
        <Button
          to="/products"
          variant="secondary"
          size="lg"
          className="w-full sm:w-auto"
        >
          Continue shopping
        </Button>

        <Button
          to={`/orders/${order.id}`}
          variant="primary"
          size="lg"
          rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
          className="w-full sm:w-auto"
        >
          View order
        </Button>
      </div>
    </Container>
  );
}
