import React, { useState } from 'react';
import {
  ShoppingBag,
  Heart,
  Mail,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Textarea from '../components/ui/Textarea';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import Skeleton from '../components/ui/Skeleton';
import SkeletonText from '../components/ui/SkeletonText';
import ProductCardSkeleton from '../components/ui/ProductCardSkeleton';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Pagination from '../components/ui/Pagination';
import RatingStars from '../components/ui/RatingStars';
import QuantityStepper from '../components/ui/QuantityStepper';
import PriceTag from '../components/ui/PriceTag';
import Card from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import ErrorBoundary from '../components/ErrorBoundary';

function ExplodingComponent() {
  throw new Error('Simulated render error from Styleguide demo');
}

export default function Styleguide() {
  const toast = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [paginationPage, setPaginationPage] = useState(0);
  const [interactiveRating, setInteractiveRating] = useState(3);
  const [stepperValue, setStepperValue] = useState(1);
  const [triggerError, setTriggerError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-16">
        {/* Header */}
        <header className="border-b border-slate-200 pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Development Environment Only
          </div>
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">
            ShopSmart Design System
          </h1>
          <p className="mt-2 text-base text-slate-600">
            Design tokens, primitives, accessible interactive components, and styleguide.
          </p>
        </header>

        {/* 1. Colour Swatches */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">1. Colour Swatches</h2>
            <p className="text-sm text-slate-500">
              Indigo primary scale, Amber accent, Slate neutrals, and semantic states.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-2">Primary (Indigo)</h3>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 text-center text-xs">
                {[
                  { name: '50', hex: '#EEF2FF', bg: 'bg-indigo-50', text: 'text-slate-800' },
                  { name: '100', hex: '#E0E7FF', bg: 'bg-indigo-100', text: 'text-slate-800' },
                  { name: '200', hex: '#C7D2FE', bg: 'bg-indigo-200', text: 'text-slate-800' },
                  { name: '300', hex: '#A5B4FC', bg: 'bg-indigo-300', text: 'text-slate-800' },
                  { name: '400', hex: '#818CF8', bg: 'bg-indigo-400', text: 'text-white' },
                  { name: '500', hex: '#6366F1', bg: 'bg-indigo-500', text: 'text-white' },
                  { name: '600', hex: '#4F46E5', bg: 'bg-indigo-600', text: 'text-white' },
                  { name: '700', hex: '#4338CA', bg: 'bg-indigo-700', text: 'text-white' },
                  { name: '800', hex: '#3730A3', bg: 'bg-indigo-800', text: 'text-white' },
                  { name: '900', hex: '#312E81', bg: 'bg-indigo-900', text: 'text-white' },
                ].map((c) => (
                  <div key={c.name} className="flex flex-col items-center">
                    <div
                      className={`w-full h-14 rounded-xl shadow-2xs flex items-center justify-center font-semibold ${c.bg} ${c.text}`}
                    >
                      {c.name}
                    </div>
                    <span className="mt-1 text-[11px] text-slate-500">{c.hex}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-2">Accent, Success & Danger</h3>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                <div className="flex flex-col items-center">
                  <div className="w-full h-14 rounded-xl shadow-2xs flex items-center justify-center font-semibold bg-amber-500 text-white">
                    Accent
                  </div>
                  <span className="mt-1 text-[11px] text-slate-500">#F59E0B</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-full h-14 rounded-xl shadow-2xs flex items-center justify-center font-semibold bg-green-600 text-white">
                    Success
                  </div>
                  <span className="mt-1 text-[11px] text-slate-500">#16A34A</span>
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-full h-14 rounded-xl shadow-2xs flex items-center justify-center font-semibold bg-red-600 text-white">
                    Danger
                  </div>
                  <span className="mt-1 text-[11px] text-slate-500">#DC2626</span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-2">Neutrals (Slate)</h3>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 text-center text-xs">
                {[
                  { name: '50', bg: 'bg-slate-50', text: 'text-slate-800' },
                  { name: '100', bg: 'bg-slate-100', text: 'text-slate-800' },
                  { name: '200', bg: 'bg-slate-200', text: 'text-slate-800' },
                  { name: '300', bg: 'bg-slate-300', text: 'text-slate-800' },
                  { name: '400', bg: 'bg-slate-400', text: 'text-white' },
                  { name: '500', bg: 'bg-slate-500', text: 'text-white' },
                  { name: '600', bg: 'bg-slate-600', text: 'text-white' },
                  { name: '700', bg: 'bg-slate-700', text: 'text-white' },
                  { name: '800', bg: 'bg-slate-800', text: 'text-white' },
                  { name: '900', bg: 'bg-slate-900', text: 'text-white' },
                ].map((c) => (
                  <div key={c.name} className="flex flex-col items-center">
                    <div
                      className={`w-full h-14 rounded-xl shadow-2xs border border-slate-200/50 flex items-center justify-center font-semibold ${c.bg} ${c.text}`}
                    >
                      {c.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Type Scale */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">2. Type Scale (Inter)</h2>
          <Card className="p-6 space-y-4 divide-y divide-slate-100">
            <div>
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                Display
              </span>
              <p className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
                Shopping that knows you.
              </p>
            </div>
            <div className="pt-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                H1
              </span>
              <h1 className="text-3xl font-bold text-slate-900">Recommended for You</h1>
            </div>
            <div className="pt-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                H2
              </span>
              <h2 className="text-2xl font-semibold text-slate-900">Trending Now</h2>
            </div>
            <div className="pt-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                H3
              </span>
              <h3 className="text-lg font-semibold text-slate-900">Nike Air Max Pulse</h3>
            </div>
            <div className="pt-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                Body
              </span>
              <p className="text-base text-slate-600">
                Crafted with breathable mesh, soft foam cushioning, and an iconic silhouette.
              </p>
            </div>
            <div className="pt-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                Small & Caption
              </span>
              <p className="text-sm text-slate-500">Free delivery on orders above ₹499</p>
              <p className="text-xs text-slate-400 mt-1">Inclusive of all taxes</p>
            </div>
          </Card>
        </section>

        {/* 3. Buttons */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">3. Buttons</h2>
            <p className="text-sm text-slate-500">
              Every variant across sizes (sm, md, lg), loading, disabled, with icons, and as a Link.
            </p>
          </div>

          <Card className="p-6 space-y-6">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-700">Variants & Sizes</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" size="sm">Primary Sm</Button>
                <Button variant="primary" size="md">Primary Md</Button>
                <Button variant="primary" size="lg">Primary Lg</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button variant="secondary" size="sm">Secondary Sm</Button>
                <Button variant="secondary" size="md">Secondary Md</Button>
                <Button variant="secondary" size="lg">Secondary Lg</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button variant="ghost" size="sm">Ghost Sm</Button>
                <Button variant="ghost" size="md">Ghost Md</Button>
                <Button variant="ghost" size="lg">Ghost Lg</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button variant="danger" size="sm">Danger Sm</Button>
                <Button variant="danger" size="md">Danger Md</Button>
                <Button variant="danger" size="lg">Danger Lg</Button>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-700">States</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" loading>Loading</Button>
                <Button variant="primary" disabled>Disabled</Button>
                <Button variant="secondary" disabled>Disabled</Button>
                <Button variant="danger" disabled>Disabled</Button>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-700">With Icons & As a Link</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" leftIcon={<ShoppingBag className="w-4 h-4" />}>
                  Add to Cart
                </Button>
                <Button variant="secondary" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Continue
                </Button>
                <Button variant="ghost" leftIcon={<Heart className="w-4 h-4" />}>
                  Wishlist
                </Button>
                <Button to="/" variant="secondary">
                  Link to Home
                </Button>
              </div>
            </div>
          </Card>
        </section>

        {/* 4. Form Controls */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">4. Form Controls</h2>
            <p className="text-sm text-slate-500">
              Inputs, Select, Textarea with visible labels, validation errors, hints, and password toggles.
            </p>
          </div>

          <Card className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <Input
                label="Default Input"
                placeholder="Enter your full name"
                hint="As it appears on your ID"
              />

              <Input
                label="Filled Input"
                defaultValue="Alex Johnson"
              />

              <Input
                label="Required with Icon"
                required
                leftIcon={<Mail className="w-4 h-4" />}
                placeholder="you@example.com"
              />

              <Input
                label="Password with Toggle"
                type="password"
                required
                defaultValue="SecretPass123"
              />

              <Input
                label="Input with Error"
                defaultValue="invalid-email"
                error="Please enter a valid email address."
              />

              <Input
                label="Disabled Input"
                disabled
                defaultValue="Locked value"
                hint="This field cannot be edited."
              />

              <Select
                label="Select Category"
                required
                options={[
                  { value: '', label: 'Select a category...' },
                  { value: 'footwear', label: 'Footwear' },
                  { value: 'electronics', label: 'Electronics' },
                  { value: 'fashion', label: 'Fashion' },
                ]}
                hint="Filter items by category"
              />

              <Select
                label="Select with Error"
                required
                error="Category selection is required."
                options={[{ value: '', label: 'None chosen' }]}
              />

              <div className="sm:col-span-2">
                <Textarea
                  label="Shipping Address"
                  required
                  placeholder="Street, locality, landmark"
                  hint="Provide accurate delivery details"
                />
              </div>

              <div className="sm:col-span-2">
                <Textarea
                  label="Textarea with Error"
                  defaultValue="Short"
                  error="Address must be at least 10 characters long."
                />
              </div>
            </div>
          </Card>
        </section>

        {/* 5. Badges, Spinner & Skeletons */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">5. Badges, Spinner & Skeletons</h2>
          </div>

          <Card className="p-6 space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Badges</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="neutral" size="sm">Neutral Sm</Badge>
                <Badge variant="neutral" size="md">Neutral Md</Badge>
                <Badge variant="primary" size="md">Primary</Badge>
                <Badge variant="success" size="md">Success</Badge>
                <Badge variant="warning" size="md">Warning</Badge>
                <Badge variant="danger" size="md">Danger</Badge>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Spinner</h3>
              <div className="flex items-center gap-4 text-indigo-600">
                <Spinner size="sm" />
                <Spinner size="md" />
                <Spinner size="lg" />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Skeletons</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <span className="text-xs text-slate-400 font-medium block mb-2">Base Skeleton</span>
                  <Skeleton className="h-32 w-full" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-medium block mb-2">SkeletonText (3 lines)</span>
                  <SkeletonText lines={3} />
                </div>
                <div>
                  <span className="text-xs text-slate-400 font-medium block mb-2">ProductCardSkeleton</span>
                  <ProductCardSkeleton />
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* 6. Toasts & Modal */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">6. Toasts & Modal Dialog</h2>
          </div>

          <Card className="p-6 space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Trigger Toasts</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  onClick={() => toast.success('Product successfully added to your cart!')}
                >
                  Fire Success Toast
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => toast.error('Payment verification failed. Please try again.')}
                >
                  Fire Error Toast
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => toast.info('We updated your personalized recommendations.')}
                >
                  Fire Info Toast
                </Button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Modal Dialog</h3>
              <Button variant="primary" onClick={() => setModalOpen(true)}>
                Open Modal Demo
              </Button>

              <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Deactivate Product"
                footer={
                  <>
                    <Button variant="secondary" onClick={() => setModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => {
                        setModalOpen(false);
                        toast.success('Product has been deactivated.');
                      }}
                    >
                      Confirm Deactivate
                    </Button>
                  </>
                }
              >
                <p>
                  Are you sure you want to deactivate this product from the store catalog? Customers
                  will no longer be able to view or purchase it.
                </p>
              </Modal>
            </div>
          </Card>
        </section>

        {/* 7. Empty & Error States */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">7. Empty & Error States</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <EmptyState
                icon={<ShoppingBag className="w-7 h-7" />}
                title="Your cart is empty"
                description="Looks like you haven't added anything to your cart yet. Explore our catalog to find great picks!"
                action={
                  <Button variant="primary" to="/">
                    Explore Products
                  </Button>
                }
              />
            </Card>

            <Card>
              <ErrorState
                message="We could not connect to the recommendations server."
                onRetry={() => toast.info('Retrying connection to backend...')}
              />
            </Card>
          </div>
        </section>

        {/* 8. Interactive Widgets: Pagination, Rating, Quantity, Price */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">8. Interactive Widgets</h2>
          </div>

          <Card className="p-6 space-y-8 divide-y divide-slate-100">
            {/* Pagination */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-2">
                Pagination Demo (Page {paginationPage + 1} of 12)
              </h3>
              <Pagination
                page={paginationPage}
                totalPages={12}
                onChange={setPaginationPage}
              />
            </div>

            {/* Rating Stars */}
            <div className="pt-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Rating Stars</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-16">0 stars:</span>
                  <RatingStars value={0} />
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-16">3.5 stars:</span>
                  <RatingStars value={3.5} count={128} />
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-16">4.4 stars:</span>
                  <RatingStars value={4.4} count={842} />
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-16">5.0 stars:</span>
                  <RatingStars value={5.0} count={95} />
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <span className="text-xs text-slate-500 w-16 font-semibold">Interactive:</span>
                  <RatingStars
                    value={interactiveRating}
                    interactive
                    onChange={setInteractiveRating}
                  />
                  <span className="text-xs text-slate-600 font-medium ml-2">
                    ({interactiveRating} of 5 selected)
                  </span>
                </div>
              </div>
            </div>

            {/* Quantity Stepper */}
            <div className="pt-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">
                Quantity Stepper (min 1, max 5)
              </h3>
              <div className="flex items-center gap-4">
                <QuantityStepper
                  value={stepperValue}
                  min={1}
                  max={5}
                  onChange={setStepperValue}
                />
                <span className="text-xs text-slate-500">Current quantity: {stepperValue}</span>
              </div>
            </div>

            {/* Price Tags */}
            <div className="pt-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Price Tags</h3>
              <div className="flex flex-wrap items-baseline gap-6">
                <div>
                  <span className="text-xs text-slate-400 block mb-1">Small</span>
                  <PriceTag value={499} size="sm" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">Medium (with strikethrough)</span>
                  <PriceTag value={1299.5} originalPrice={1999} size="md" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">Large</span>
                  <PriceTag value={14999} size="lg" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">Extra Large</span>
                  <PriceTag value={128999} originalPrice={149999} size="xl" />
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* 11. Error Boundary Demo */}
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">11. Error boundary demo</h2>
            <p className="text-sm text-slate-500">
              Graceful fallback when an unhandled error occurs during component render.
            </p>
          </div>

          <Card className="p-6">
            <ErrorBoundary>
              {triggerError ? (
                <ExplodingComponent />
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">
                    Click the button below to simulate an uncaught rendering error inside an ErrorBoundary.
                  </p>
                  <Button
                    variant="danger"
                    onClick={() => setTriggerError(true)}
                  >
                    Trigger render error
                  </Button>
                </div>
              )}
            </ErrorBoundary>
          </Card>
        </section>
      </div>
    </div>
  );
}
