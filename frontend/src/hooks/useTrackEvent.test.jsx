import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import useTrackEvent from './useTrackEvent';
import * as AuthContextModule from '../context/AuthContext';
import * as trackerModule from '../tracking/tracker';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../components/ui/Toast';
import { TOKEN_KEY } from '../utils/constants';

vi.mock('../tracking/tracker', () => ({
  trackEvent: vi.fn(),
  resetTracker: vi.fn(),
}));

function HookConsumer({ onTrackReady }) {
  const track = useTrackEvent();
  React.useEffect(() => {
    onTrackReady?.(track);
  }, [track, onTrackReady]);

  return (
    <div>
      <button onClick={() => track(42, 'VIEW')}>Track View</button>
      <button onClick={() => track(42, 'CART')}>Track Cart</button>
    </div>
  );
}

function AuthAndTrackConsumer() {
  const auth = useAuth();
  const track = useTrackEvent();

  return (
    <div>
      <div data-testid="status">{auth.status}</div>
      <button onClick={() => track(42, 'VIEW')}>Track View</button>
      <button onClick={() => auth.logout()}>Logout</button>
    </div>
  );
}

describe('useTrackEvent hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('does nothing when user is a guest', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      isAuthenticated: false,
      user: null,
    });

    render(<HookConsumer />);

    screen.getByText('Track View').click();
    screen.getByText('Track Cart').click();

    expect(trackerModule.trackEvent).not.toHaveBeenCalled();
  });

  it('tracks event when user is authenticated', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, name: 'Alice' },
    });

    render(<HookConsumer />);

    screen.getByText('Track View').click();
    expect(trackerModule.trackEvent).toHaveBeenCalledWith(42, 'VIEW');

    screen.getByText('Track Cart').click();
    expect(trackerModule.trackEvent).toHaveBeenCalledWith(42, 'CART');
  });

  it('returns a stable track function across rerenders', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, name: 'Alice' },
    });

    const trackFns = [];
    const { rerender } = render(<HookConsumer onTrackReady={(fn) => trackFns.push(fn)} />);
    rerender(<HookConsumer onTrackReady={(fn) => trackFns.push(fn)} />);

    expect(trackFns.length).toBeGreaterThanOrEqual(1);
    expect(trackFns[0]).toBe(trackFns[trackFns.length - 1]);
  });

  it('logout resets the tracker', async () => {
    vi.restoreAllMocks(); // restore mock so real AuthProvider runs
    localStorage.setItem(TOKEN_KEY, 'test-token');

    render(
      <ToastProvider>
        <AuthProvider>
          <AuthAndTrackConsumer />
        </AuthProvider>
      </ToastProvider>
    );

    await act(async () => {
      screen.getByText('Logout').click();
    });

    expect(trackerModule.resetTracker).toHaveBeenCalled();
  });
});
