import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import useHomeRecommendations from './useHomeRecommendations';
import * as AuthContextModule from '../context/AuthContext';
import * as recommendationsApi from '../api/recommendations';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../api/recommendations', () => ({
  getHomeRecommendations: vi.fn(),
}));

function HookConsumer({ onResult }) {
  const result = useHomeRecommendations();
  React.useEffect(() => {
    onResult?.(result);
  }, [result, onResult]);

  return (
    <div>
      <div data-testid="loading">{String(result.loading)}</div>
      <div data-testid="has-data">{result.data ? 'yes' : 'no'}</div>
      <div data-testid="error">{result.error ? String(result.error) : ''}</div>
      <button onClick={() => result.reload()}>Reload</button>
    </div>
  );
}

describe('useHomeRecommendations hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not fetch while auth status is loading', () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'loading',
      user: null,
      isAuthenticated: false,
    });

    render(<HookConsumer />);

    expect(recommendationsApi.getHomeRecommendations).not.toHaveBeenCalled();
    expect(screen.getByTestId('loading')).toHaveTextContent('false');
    expect(screen.getByTestId('has-data')).toHaveTextContent('no');
  });

  it('fetches recommendations once auth status is ready (guest)', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'guest',
      user: null,
      isAuthenticated: false,
    });

    const mockData = { personalized: false, sections: [] };
    recommendationsApi.getHomeRecommendations.mockResolvedValueOnce(mockData);

    render(<HookConsumer />);

    await waitFor(() => {
      expect(screen.getByTestId('has-data')).toHaveTextContent('yes');
    });

    expect(recommendationsApi.getHomeRecommendations).toHaveBeenCalledTimes(1);
  });

  it('refetches when user logs in and when user logs out', async () => {
    let currentAuth = {
      status: 'guest',
      user: null,
      isAuthenticated: false,
    };
    AuthContextModule.useAuth.mockImplementation(() => currentAuth);

    recommendationsApi.getHomeRecommendations.mockResolvedValue({
      personalized: false,
      sections: [],
    });

    const { rerender } = render(<HookConsumer />);

    await waitFor(() => {
      expect(recommendationsApi.getHomeRecommendations).toHaveBeenCalledTimes(1);
    });

    // User logs in
    currentAuth = {
      status: 'authenticated',
      user: { id: 42, name: 'Alice' },
      isAuthenticated: true,
    };
    rerender(<HookConsumer />);

    await waitFor(() => {
      expect(recommendationsApi.getHomeRecommendations).toHaveBeenCalledTimes(2);
    });

    // User logs out
    currentAuth = {
      status: 'guest',
      user: null,
      isAuthenticated: false,
    };
    rerender(<HookConsumer />);

    await waitFor(() => {
      expect(recommendationsApi.getHomeRecommendations).toHaveBeenCalledTimes(3);
    });
  });

  it('returns error and reload triggers a refetch', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'guest',
      user: null,
      isAuthenticated: false,
    });

    const error = new Error('Network error');
    recommendationsApi.getHomeRecommendations.mockRejectedValueOnce(error);

    render(<HookConsumer />);

    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('Network error');
    });

    // Now reload succeeds
    recommendationsApi.getHomeRecommendations.mockResolvedValueOnce({
      personalized: false,
      sections: [],
    });

    await act(async () => {
      screen.getByText('Reload').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('has-data')).toHaveTextContent('yes');
      expect(screen.getByTestId('error')).toHaveTextContent('');
    });
    expect(recommendationsApi.getHomeRecommendations).toHaveBeenCalledTimes(2);
  });

  it('quietReload fetches fresh recommendations without setting loading to true', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'guest',
      user: null,
      isAuthenticated: false,
    });

    let hookResult;
    recommendationsApi.getHomeRecommendations.mockResolvedValueOnce({
      personalized: false,
      sections: [{ key: 'OLD', title: 'Old Section', items: [] }],
    });

    render(<HookConsumer onResult={(res) => { hookResult = res; }} />);

    await waitFor(() => {
      expect(hookResult.data?.sections[0]?.title).toBe('Old Section');
      expect(hookResult.loading).toBe(false);
      expect(hookResult.lastLoadedAt).toBeGreaterThan(0);
    });

    let resolveQuiet;
    const quietPromise = new Promise((resolve) => {
      resolveQuiet = resolve;
    });
    recommendationsApi.getHomeRecommendations.mockImplementationOnce(() => quietPromise);

    await act(async () => {
      hookResult.quietReload();
    });

    // While in flight, loading must remain false and data remains visible
    expect(hookResult.loading).toBe(false);
    expect(hookResult.isRefreshing).toBe(true);
    expect(hookResult.data?.sections[0]?.title).toBe('Old Section');

    await act(async () => {
      resolveQuiet({
        personalized: false,
        sections: [{ key: 'NEW', title: 'New Section', items: [] }],
      });
    });

    await waitFor(() => {
      expect(hookResult.isRefreshing).toBe(false);
      expect(hookResult.data?.sections[0]?.title).toBe('New Section');
    });
  });
});
