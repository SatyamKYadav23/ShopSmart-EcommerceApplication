# 06 — UI / UX Guide

Goal: a modern, clean, trustworthy shopping UI (think polished marketplace: airy spacing, soft shadows, strong product imagery).

## 1. Design Tokens (Tailwind config)
| Token | Value |
|---|---|
| Primary | Indigo `#4F46E5` (hover `#4338CA`, light `#EEF2FF`) |
| Accent | Amber `#F59E0B` (ratings, badges, deals) |
| Success / Danger | `#16A34A` / `#DC2626` |
| Neutrals | Slate scale (`slate-50` page bg, `slate-900` text, `slate-500` secondary) |
| Font | Inter (Google Fonts), weights 400/500/600/700 |
| Radius | cards `rounded-2xl`, buttons/inputs `rounded-xl` |
| Shadow | `shadow-sm` default, `shadow-lg` on hover |
| Container | `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` |
| Breakpoints | Tailwind defaults (sm 640, md 768, lg 1024, xl 1280) |
Optional: dark mode via `class` strategy (nice-to-have, Phase 10).

## 2. Core Components
Button (primary/secondary/ghost, loading state), Input, Select, Badge, Skeleton, Toast, Modal, Pagination, RatingStars, QuantityStepper, EmptyState, ErrorState, PriceTag (₹ formatting, `en-IN`), **ProductCard**, **ProductRow** (horizontal scroller with arrows), Navbar, Footer.

### ProductCard
Square image (hover zoom), wishlist heart (top-right), category chip, name (2-line clamp), stars + count, price, "Add to cart" button on hover/always on mobile, "Out of stock" overlay. On recommended items show a small reason tag (e.g. "Trending right now") under the name.

## 3. Pages & Layout
| Page | Route | Key UI |
|---|---|---|
| Home | `/` | Hero banner with search; category chips; sections in order: **Recommended for You**, Because you viewed X, Trending Now, New Arrivals (each a ProductRow with "See all"); guest banner "Sign in for personalized picks" |
| Product List | `/products` | Left filter sidebar (category, brand, price slider, rating), top sort dropdown + result count, responsive grid 2/3/4 cols, pagination; filters collapse to a drawer on mobile |
| Product Detail | `/products/:id` | Image, title, price, rating, stock, quantity stepper, Add to cart / Wishlist, description tabs (Details, Reviews), review form, **Similar Products** row |
| Cart | `/cart` | Line items with steppers, order summary card (subtotal, shipping free, total), checkout CTA |
| Checkout | `/checkout` | Address form, payment option radio (COD / Dummy Card), summary, Place Order |
| Order Success | `/orders/:id/success` | Confirmation illustration + order summary |
| Orders | `/orders`, `/orders/:id` | Cards with status badge, timeline on detail |
| Wishlist | `/wishlist` | Grid of ProductCards |
| Login / Register | `/login`, `/register` | Centered card, validation messages, link between them |
| Admin | `/admin`, `/admin/products`, `/admin/orders` | Sidebar layout, stat cards, data tables, product form modal |

## 4. Navbar
Logo "ShopSmart" (indigo, bold) · search bar (debounced, navigates to `/products?q=`) · wishlist icon · cart icon with count badge · user menu (Orders, Wishlist, Logout) or Login/Register buttons. Sticky, blur background, mobile hamburger.

## 5. UX Rules
1. Every list: skeleton loading, empty state with CTA, error state with Retry.
2. Optimistic UI for wishlist toggle and cart quantity changes; toast on success/failure.
3. Protected routes redirect to `/login` and return after login.
4. Forms: inline validation, disabled submit while loading, show server field errors.
5. Images: `loading="lazy"`, fixed aspect ratio to avoid layout shift, fallback placeholder on error.
6. Accessibility: semantic HTML, labels, alt text, visible focus ring, color contrast AA, keyboard-operable menus/modals.
7. Tracking (invisible): send VIEW when product detail loads (once per mount), WISHLIST on heart add, CART on add to cart. Failures never block UI.
8. Motion: subtle (150–200 ms transitions), no heavy animations.
9. Currency: `₹` with `Intl.NumberFormat('en-IN')`.

## 6. Visual Polish Checklist
- Consistent 8px spacing scale; section headings `text-2xl font-semibold`.
- Hero uses gradient (indigo -> violet) with subtle pattern; rounded-3xl.
- Product rows have fade edges and scroll buttons on desktop.
- Skeletons match final layout dimensions.
- Favicon, page titles per route, 404 page.
