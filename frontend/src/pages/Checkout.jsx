import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ChevronRight,
  CreditCard,
  Banknote,
  AlertCircle,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { placeOrder } from '../api/orders';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { formatCurrency } from '../utils/format';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import OrderSummary from '../components/cart/OrderSummary';
import cn from '../utils/cn';

function validateField(fieldName, value) {
  const trimmed = value ? String(value).trim() : '';
  switch (fieldName) {
    case 'name':
      if (!trimmed) return 'Full name is required';
      if (trimmed.length > 100) return 'Name must not exceed 100 characters';
      return '';
    case 'phone': {
      if (!trimmed) return 'Phone number is required';
      if (trimmed.length > 20) return 'Phone must not exceed 20 characters';
      // optional leading + followed by 7 to 15 digits, spaces and hyphens allowed
      const phoneRegex = /^\+?(?:[\s-]*\d){7,15}[\s-]*$/;
      if (!phoneRegex.test(trimmed)) {
        return 'Phone must be 7 to 15 digits (spaces, hyphens and leading + allowed)';
      }
      return '';
    }
    case 'street':
      if (!trimmed) return 'Street address is required';
      if (trimmed.length < 5) return 'Street address must be at least 5 characters';
      return '';
    case 'city':
      if (!trimmed) return 'City is required';
      return '';
    case 'pin':
      if (!trimmed) return 'PIN code is required';
      if (!/^\d{6}$/.test(trimmed)) return 'PIN code must be exactly 6 digits';
      return '';
    default:
      return '';
  }
}

export default function Checkout() {
  useDocumentTitle('Checkout');
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { cart, refreshCart } = useCart();

  const [initialLoading, setInitialLoading] = useState(true);

  // Form values
  const [name, setName] = useState(user?.name || '');
  const [prevUserName, setPrevUserName] = useState(user?.name);
  if (user?.name !== prevUserName) {
    setPrevUserName(user?.name);
    if (!name && user?.name) {
      setName(user.name);
    }
  }

  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [pin, setPin] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');

  // Form validation & submission state
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Field refs for focusing on error
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const streetRef = useRef(null);
  const cityRef = useRef(null);
  const pinRef = useRef(null);

  // Initial cart load and validation
  useEffect(() => {
    let ignore = false;
    refreshCart()
      .then((data) => {
        if (ignore) return;
        const currentCart = data || cart;
        if (!currentCart || !currentCart.items || currentCart.items.length === 0) {
          toast.info('Your cart is empty.');
          navigate('/cart', { replace: true });
          return;
        }

        const hasOverStock = currentCart.items.some(
          (item) => item.quantity > (item.product?.stock ?? 0)
        );
        if (hasOverStock) {
          toast.error('Please fix the quantities in your cart first.');
          navigate('/cart', { replace: true });
          return;
        }

        setInitialLoading(false);
      })
      .catch(() => {
        if (ignore) return;
        setInitialLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [refreshCart, cart, navigate, toast]);

  const handleBlur = (fieldName) => {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    let val = '';
    if (fieldName === 'name') val = name;
    if (fieldName === 'phone') val = phone;
    if (fieldName === 'street') val = street;
    if (fieldName === 'city') val = city;
    if (fieldName === 'pin') val = pin;

    const error = validateField(fieldName, val);
    setErrors((prev) => ({ ...prev, [fieldName]: error }));
  };

  const handleChange = (fieldName, val) => {
    if (fieldName === 'name') setName(val);
    if (fieldName === 'phone') setPhone(val);
    if (fieldName === 'street') setStreet(val);
    if (fieldName === 'city') setCity(val);
    if (fieldName === 'pin') setPin(val);

    if (touched[fieldName]) {
      const error = validateField(fieldName, val);
      setErrors((prev) => ({ ...prev, [fieldName]: error }));
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (submitting) return;

    const newErrors = {
      name: validateField('name', name),
      phone: validateField('phone', phone),
      street: validateField('street', street),
      city: validateField('city', city),
      pin: validateField('pin', pin),
    };

    const fullAddress = `${street.trim()}, ${city.trim()} - ${pin.trim()}`;
    if (!newErrors.street && fullAddress.length > 400) {
      newErrors.street = 'Shipping address must not exceed 400 characters';
    }

    setTouched({
      name: true,
      phone: true,
      street: true,
      city: true,
      pin: true,
    });
    setErrors(newErrors);

    // Focus the first invalid field
    const fieldList = [
      { key: 'name', ref: nameRef },
      { key: 'phone', ref: phoneRef },
      { key: 'street', ref: streetRef },
      { key: 'city', ref: cityRef },
      { key: 'pin', ref: pinRef },
    ];

    const firstInvalid = fieldList.find((f) => newErrors[f.key]);
    if (firstInvalid) {
      firstInvalid.ref.current?.focus();
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const order = await placeOrder({
        paymentMethod,
        shippingName: name.trim(),
        shippingPhone: phone.trim(),
        shippingAddress: fullAddress,
      });

      await refreshCart();
      navigate(`/orders/${order.id}/success`, {
        replace: true,
        state: { order },
      });
    } catch (err) {
      setSubmitting(false);
      const status = err?.response?.status;
      const data = err?.response?.data;

      if (status === 409) {
        // Insufficient stock: refresh cart in background, show red banner with action
        refreshCart().catch(() => {});
        setSubmitError({
          is409: true,
          message: data?.message || 'Insufficient stock for some items in your cart.',
        });
        return;
      }

      if (status === 400) {
        if (data?.message === 'Cart is empty') {
          navigate('/cart', { replace: true });
          return;
        }

        const fieldErrs = getFieldErrors(err);
        if (Object.keys(fieldErrs).length > 0) {
          const mapped = {};
          if (fieldErrs.shippingName) mapped.name = fieldErrs.shippingName;
          if (fieldErrs.shippingPhone) mapped.phone = fieldErrs.shippingPhone;
          if (fieldErrs.shippingAddress) mapped.street = fieldErrs.shippingAddress;

          setErrors((prev) => ({ ...prev, ...mapped }));
          const firstErrField = fieldList.find((f) => mapped[f.key]);
          if (firstErrField) {
            firstErrField.ref.current?.focus();
          }
          return;
        }
      }

      // Any other or network error
      setSubmitError({
        is409: false,
        message: getErrorMessage(err),
      });
    }
  };

  if (initialLoading) {
    return (
      <Container className="py-8 space-y-6" aria-busy="true">
        {/* Step indicator skeleton */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12 rounded" />
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-12 rounded" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <Card className="p-6 space-y-4 rounded-2xl border border-slate-100">
              <Skeleton className="h-6 w-40 rounded" />
              <div className="space-y-4">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              </div>
            </Card>

            <Card className="p-6 space-y-4 rounded-2xl border border-slate-100">
              <Skeleton className="h-6 w-36 rounded" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
              </div>
            </Card>
          </div>

          <div className="lg:col-span-5 xl:col-span-4">
            <Card className="p-6 space-y-4 rounded-2xl border border-slate-100">
              <Skeleton className="h-6 w-32 rounded" />
              <div className="space-y-3">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
              <Skeleton className="h-10 w-full rounded-xl" />
            </Card>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container className="py-8">
      {/* Step Header */}
      <nav
        aria-label="Checkout steps"
        className="mb-6 flex items-center gap-2 text-sm text-slate-500 font-medium"
      >
        <Link
          to="/cart"
          className="hover:text-indigo-600 transition-colors duration-150"
        >
          Cart
        </Link>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        <span className="text-indigo-600 font-bold" aria-current="step">
          Checkout
        </span>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        <span className="text-slate-400">Done</span>
      </nav>

      {/* Main Error Banner */}
      {submitError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-3 shadow-2xs"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 text-sm">
            <p className="font-semibold text-red-900">{submitError.message}</p>
            {submitError.is409 && (
              <div className="mt-2">
                <Link
                  to="/cart"
                  className="inline-flex items-center text-sm font-semibold text-red-700 hover:text-red-800 underline transition-colors"
                >
                  Review your cart
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Form Cards */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* Shipping Card */}
            <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-5">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Truck className="w-5 h-5 text-indigo-600" aria-hidden="true" />
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                  Shipping details
                </h2>
              </div>

              <div className="space-y-4">
                <Input
                  ref={nameRef}
                  id="checkout-name"
                  label="Full name"
                  required
                  placeholder="Enter your full name"
                  value={name}
                  error={errors.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  onBlur={() => handleBlur('name')}
                  maxLength={100}
                />

                <Input
                  ref={phoneRef}
                  id="checkout-phone"
                  label="Phone number"
                  required
                  type="tel"
                  placeholder="+91 9876543210"
                  hint="Optional leading +, 7 to 15 digits"
                  value={phone}
                  error={errors.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  onBlur={() => handleBlur('phone')}
                />

                <Textarea
                  ref={streetRef}
                  id="checkout-street"
                  label="Street address"
                  required
                  rows={3}
                  placeholder="Flat, house no., building, street/locality"
                  value={street}
                  error={errors.street}
                  onChange={(e) => handleChange('street', e.target.value)}
                  onBlur={() => handleBlur('street')}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    ref={cityRef}
                    id="checkout-city"
                    label="City"
                    required
                    placeholder="Enter city"
                    value={city}
                    error={errors.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    onBlur={() => handleBlur('city')}
                  />

                  <Input
                    ref={pinRef}
                    id="checkout-pin"
                    label="PIN code"
                    required
                    maxLength={6}
                    placeholder="e.g. 400001"
                    value={pin}
                    error={errors.pin}
                    onChange={(e) => handleChange('pin', e.target.value)}
                    onBlur={() => handleBlur('pin')}
                  />
                </div>
              </div>
            </Card>

            {/* Payment Card */}
            <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-5">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <CreditCard className="w-5 h-5 text-indigo-600" aria-hidden="true" />
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                  Payment method
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Payment method">
                {/* Cash on Delivery Card */}
                <label
                  className={cn(
                    'relative flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-150',
                    paymentMethod === 'COD'
                      ? 'border-indigo-600 bg-indigo-50/30 ring-1 ring-indigo-600'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-slate-700" aria-hidden="true" />
                      <span className="font-semibold text-slate-900 text-sm">
                        Cash on Delivery
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pay with cash upon delivery
                    </p>
                  </div>
                </label>

                {/* Card (demo) Card */}
                <label
                  className={cn(
                    'relative flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-150',
                    paymentMethod === 'DUMMY_CARD'
                      ? 'border-indigo-600 bg-indigo-50/30 ring-1 ring-indigo-600'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="DUMMY_CARD"
                    checked={paymentMethod === 'DUMMY_CARD'}
                    onChange={() => setPaymentMethod('DUMMY_CARD')}
                    className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-slate-700" aria-hidden="true" />
                      <span className="font-semibold text-slate-900 text-sm">
                        Card (demo)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Simulated card payment
                    </p>
                  </div>
                </label>
              </div>

              {/* Demo card info note */}
              {paymentMethod === 'DUMMY_CARD' && (
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-700 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-medium">
                    Demo only: no card details are collected or stored.
                  </p>
                </div>
              )}
            </Card>
          </div>

          {/* Right Column: OrderSummary */}
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
            <OrderSummary
              items={cart?.items || []}
              subtotal={cart?.subtotal || 0}
              itemCount={cart?.itemCount || 0}
              showItems={true}
            >
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting}
                disabled={submitting}
                onClick={handleSubmit}
              >
                Place order · {formatCurrency(cart?.subtotal || 0)}
              </Button>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-500 pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Safe and secure checkout</span>
              </div>
            </OrderSummary>
          </div>
        </div>
      </form>
    </Container>
  );
}
