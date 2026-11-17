import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Home from './Home';
import * as AuthContextModule from '../context/AuthContext';
import * as useCategoriesModule from '../hooks/useCategories';
import * as useHomeRecommendationsModule from '../hooks/useHomeRecommendations';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../hooks/useCategories', () => ({
  default: vi.fn(),
}));

vi.mock('../hooks/useHomeRecommendations', () => ({
  default: vi.fn(),
}));

vi.mock('../context/CartContext', () => ({
  useCart: () => ({ addToCart: vi.fn(), cart: { items: [] } }),
}));

vi.mock('../context/WishlistContext', () => ({
  useWishlist: () => ({ isWishlisted: () => false, toggle: vi.fn() }),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

describe('Home page', () => {
  const mockCategories = [
    { id: 1, name: 'Electronics', slug: 'electronics', productCount: 15 },
    { id: 2, name: 'Fashion', slug: 'fashion', productCount: 30 },
  ];

  const mockTrendingSection = {
    key: 'TRENDING',
    title: 'Trending Now',
    items: [
      { id: 101, name: 'Smart Watch', price: 2999, categoryId: 1, reason: 'Trending right now' },
    ],
  };

  const mockNewArrivalsSection = {
    key: 'NEW_ARRIVALS',
    title: 'New Arrivals',
    items: [
      { id: 102, name: 'Leather Wallet', price: 799, categoryId: 2, reason: 'New arrival' },
    ],
  };

  const mockRecommendedSection = {
    key: 'RECOMMENDED_FOR_YOU',
    title: 'Recommended for You',
    items: [
      { id: 103, name: 'Wireless Earbuds', price: 1999, categoryId: 1, reason: 'Popular in Electronics' },
    ],
  };

  const mockBecauseViewedSection = {
    key: 'BECAUSE_YOU_VIEWED',
    title: 'Because you viewed Electronics',
    items: [
      { id: 104, name: 'Mechanical Keyboard', price: 3499, categoryId: 1, reason: 'More from Logitech' },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useCategoriesModule.default.mockReturnValue({
      categories: mockCategories,
      loading: false,
      error: null,
    });
  });

  it('guest sees the hero, tiles, GuestBanner, Trending and New Arrivals rows, and no ColdStartCard', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: {
        personalized: false,
        sections: [mockTrendingSection, mockNewArrivalsSection],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Hero
    expect(screen.getByRole('heading', { level: 1, name: 'Shopping that knows you.' })).toBeInTheDocument();
    // Tiles
    expect(screen.getByRole('heading', { level: 2, name: 'Shop by category' })).toBeInTheDocument();
    // GuestBanner
    expect(screen.getByText('Sign in for picks made for you')).toBeInTheDocument();
    // No ColdStartCard
    expect(screen.queryByText('Your personal picks are on the way')).not.toBeInTheDocument();
    // Recommendation sections
    expect(screen.getByRole('heading', { level: 2, name: 'Trending Now' })).toBeInTheDocument();
    expect(screen.getByText('Smart Watch')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'New Arrivals' })).toBeInTheDocument();
    expect(screen.getByText('Leather Wallet')).toBeInTheDocument();
    // Value strip
    expect(screen.getByText('Free delivery on orders above ₹499')).toBeInTheDocument();

    // Exactly one h1
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(document.title).toBe('ShopSmart - Shopping that knows you');
  });

  it('logged-in user with personalized = false sees ColdStartCard and no GuestBanner', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { name: 'Bob' },
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: {
        personalized: false,
        sections: [mockTrendingSection, mockNewArrivalsSection],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Hero welcome
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back, Bob' })).toBeInTheDocument();
    // ColdStartCard
    expect(screen.getByText('Your personal picks are on the way')).toBeInTheDocument();
    // No GuestBanner
    expect(screen.queryByText('Sign in for picks made for you')).not.toBeInTheDocument();
    // Trending and New Arrivals
    expect(screen.getByRole('heading', { level: 2, name: 'Trending Now' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'New Arrivals' })).toBeInTheDocument();
  });

  it('personalized response renders all four sections in the server order without GuestBanner or ColdStartCard', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { name: 'Alice' },
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: {
        personalized: true,
        sections: [
          mockRecommendedSection,
          mockBecauseViewedSection,
          mockTrendingSection,
          mockNewArrivalsSection,
        ],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Neither banner should be present
    expect(screen.queryByText('Sign in for picks made for you')).not.toBeInTheDocument();
    expect(screen.queryByText('Your personal picks are on the way')).not.toBeInTheDocument();

    // Headings in order
    const h2s = screen.getAllByRole('heading', { level: 2 });
    const h2Texts = h2s.map((h) => h.textContent);
    expect(h2Texts).toContain('Shop by category');
    expect(h2Texts).toContain('Recommended for You');
    expect(h2Texts).toContain('Because you viewed Electronics');
    expect(h2Texts).toContain('Trending Now');
    expect(h2Texts).toContain('New Arrivals');

    const recIdx = h2Texts.indexOf('Recommended for You');
    const viewedIdx = h2Texts.indexOf('Because you viewed Electronics');
    const trendIdx = h2Texts.indexOf('Trending Now');
    const newIdx = h2Texts.indexOf('New Arrivals');

    expect(recIdx).toBeLessThan(viewedIdx);
    expect(viewedIdx).toBeLessThan(trendIdx);
    expect(trendIdx).toBeLessThan(newIdx);
  });

  it('loading shows skeleton rows while hero and category tiles remain', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: null,
      loading: true,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Shopping that knows you.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Shop by category' })).toBeInTheDocument();
    const loadingContainer = screen.getByTestId('recommendations-loading');
    expect(loadingContainer).toBeInTheDocument();
    expect(loadingContainer).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading', { level: 2, name: 'Trending Now' })).not.toBeInTheDocument();

    const skeletonGrids = loadingContainer.querySelectorAll('.grid');
    expect(skeletonGrids).toHaveLength(2);
    skeletonGrids.forEach((grid) => {
      expect(grid).toHaveClass('grid-cols-2');
      expect(grid).toHaveClass('md:grid-cols-3');
      expect(grid).toHaveClass('lg:grid-cols-4');
      const skeletons = grid.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThanOrEqual(8);
    });
  });

  it('error shows ErrorState and Retry reloads while hero and tiles stay', async () => {
    const mockReload = vi.fn();
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: null,
      loading: false,
      error: new Error('Network failure'),
      reload: mockReload,
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Shopping that knows you.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Shop by category' })).toBeInTheDocument();
    expect(screen.getByText('Unable to load data')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: 'Retry' });
    await act(async () => {
      retryBtn.click();
    });
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  it('an all-empty response shows the empty state with browse button', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: {
        personalized: false,
        sections: [
          { key: 'TRENDING', title: 'Trending Now', items: [] },
          { key: 'NEW_ARRIVALS', title: 'New Arrivals', items: [] },
        ],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByText('Nothing to show yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Browse all products' })).toHaveAttribute(
      'href',
      '/products'
    );
  });

  it('changing from guest to logged-in replaces the content', () => {
    let authState = {
      isAuthenticated: false,
      user: null,
    };
    let recState = {
      data: {
        personalized: false,
        sections: [mockTrendingSection],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    };

    AuthContextModule.useAuth.mockImplementation(() => authState);
    useHomeRecommendationsModule.default.mockImplementation(() => recState);

    const { rerender } = render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByText('Sign in for picks made for you')).toBeInTheDocument();

    // User logs in and recommendations start loading
    authState = {
      isAuthenticated: true,
      user: { name: 'Charlie' },
    };
    recState = {
      data: null,
      loading: true,
      error: null,
      reload: vi.fn(),
    };

    rerender(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back, Charlie' })).toBeInTheDocument();
    expect(screen.queryByText('Sign in for picks made for you')).not.toBeInTheDocument();
    expect(screen.getByTestId('recommendations-loading')).toBeInTheDocument();
  });

  it('quiet refetch keeps old rows visible while loading, then swaps new ones', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { name: 'Alice' },
    });

    let recState = {
      data: {
        personalized: true,
        sections: [mockTrendingSection],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
      quietReload: vi.fn(),
      lastLoadedAt: Date.now(),
      isRefreshing: false,
    };

    useHomeRecommendationsModule.default.mockImplementation(() => recState);

    const { rerender } = render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Initial item is visible
    expect(screen.getByText('Smart Watch')).toBeInTheDocument();
    expect(screen.queryByTestId('recommendations-loading')).not.toBeInTheDocument();

    // Now quiet reload is in flight (isRefreshing: true, loading: false)
    recState = {
      ...recState,
      isRefreshing: true,
    };
    rerender(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Old rows MUST remain visible, NO skeletons flashing
    expect(screen.getByText('Smart Watch')).toBeInTheDocument();
    expect(screen.queryByTestId('recommendations-loading')).not.toBeInTheDocument();

    // Quiet reload finishes with updated recommendations
    const updatedSection = {
      key: 'TRENDING',
      title: 'Trending Now',
      items: [
        { id: 999, name: 'Ultra Wireless Earbuds', price: 4999, categoryId: 1, reason: 'Trending today' },
      ],
    };
    recState = {
      ...recState,
      data: {
        personalized: true,
        sections: [updatedSection],
      },
      isRefreshing: false,
      lastLoadedAt: Date.now(),
    };
    rerender(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Old item swapped out for new item, still no skeleton flash
    expect(screen.queryByText('Smart Watch')).not.toBeInTheDocument();
    expect(screen.getByText('Ultra Wireless Earbuds')).toBeInTheDocument();
    expect(screen.queryByTestId('recommendations-loading')).not.toBeInTheDocument();
  });

  it('personalized response with sections of 12, 8, 12 and 12 items renders 44 cards in total with every item name present and first 4 eager', () => {
    function generateItems(prefix, count) {
      return Array.from({ length: count }).map((_, i) => ({
        id: `${prefix}-${i + 1}`,
        name: `${prefix} Product ${i + 1}`,
        price: 1000 + i * 50,
        categoryId: 1,
        imageUrl: `https://example.com/${prefix}-${i + 1}.jpg`,
        reason: `${prefix} reason`,
      }));
    }

    const recItems = generateItems('Rec', 12);
    const viewedItems = generateItems('Viewed', 8);
    const trendingItems = generateItems('Trend', 12);
    const newItems = generateItems('New', 12);

    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { name: 'Alice' },
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: {
        personalized: true,
        sections: [
          { key: 'RECOMMENDED_FOR_YOU', title: 'Recommended for You', items: recItems },
          { key: 'BECAUSE_YOU_VIEWED', title: 'Because you viewed Electronics', items: viewedItems },
          { key: 'TRENDING', title: 'Trending Now', items: trendingItems },
          { key: 'NEW_ARRIVALS', title: 'New Arrivals', items: newItems },
        ],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Total cards rendered: 12 + 8 + 12 + 12 = 44 cards
    const allProducts = [...recItems, ...viewedItems, ...trendingItems, ...newItems];
    const headings = screen.getAllByRole('heading', { level: 3 });
    const headingTexts = new Set(headings.map((h) => h.textContent));

    // Every item name is present
    allProducts.forEach((item) => {
      expect(headingTexts.has(item.name)).toBe(true);
    });

    // Images: exactly first section's first 4 are eager with fetchPriority="high", remaining 40 are lazy
    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(44);

    const eagerImages = images.filter(
      (img) => img.getAttribute('loading') === 'eager' && img.getAttribute('fetchpriority') === 'high'
    );
    const lazyImages = images.filter(
      (img) => img.getAttribute('loading') === 'lazy' && !img.getAttribute('fetchpriority')
    );

    expect(eagerImages).toHaveLength(4);
    expect(lazyImages).toHaveLength(40);
  }, 15000);

  it('guest response (Trending and New Arrivals with 12 each) renders 24 cards with first 4 eager', () => {
    function generateItems(prefix, count) {
      return Array.from({ length: count }).map((_, i) => ({
        id: `${prefix}-${i + 1}`,
        name: `${prefix} Product ${i + 1}`,
        price: 1000 + i * 50,
        categoryId: 1,
        imageUrl: `https://example.com/${prefix}-${i + 1}.jpg`,
      }));
    }

    const trendingItems = generateItems('Trend', 12);
    const newItems = generateItems('New', 12);

    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });
    useHomeRecommendationsModule.default.mockReturnValue({
      data: {
        personalized: false,
        sections: [
          { key: 'TRENDING', title: 'Trending Now', items: trendingItems },
          { key: 'NEW_ARRIVALS', title: 'New Arrivals', items: newItems },
        ],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    // Total cards rendered: 12 + 12 = 24
    const allGuestProducts = [...trendingItems, ...newItems];
    const headings = screen.getAllByRole('heading', { level: 3 });
    const headingTexts = new Set(headings.map((h) => h.textContent));

    allGuestProducts.forEach((item) => {
      expect(headingTexts.has(item.name)).toBe(true);
    });

    // First section's first 4 images eager, remaining 20 lazy
    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(24);

    const eagerImages = images.filter(
      (img) => img.getAttribute('loading') === 'eager' && img.getAttribute('fetchpriority') === 'high'
    );
    const lazyImages = images.filter(
      (img) => img.getAttribute('loading') === 'lazy' && !img.getAttribute('fetchpriority')
    );

    expect(eagerImages).toHaveLength(4);
    expect(lazyImages).toHaveLength(20);
  }, 15000);
});
