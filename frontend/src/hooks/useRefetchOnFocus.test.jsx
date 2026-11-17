import React from 'react';
import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import useRefetchOnFocus from './useRefetchOnFocus';

function TestComponent({ reload, lastLoadedAt, staleMs, isLoading }) {
  useRefetchOnFocus(reload, lastLoadedAt, staleMs, isLoading);
  return null;
}

describe('useRefetchOnFocus hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls reload when window gains focus and data is stale', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    const staleMs = 120000;
    const lastLoadedAt = now - 150000; // 150s ago, > 120s

    render(<TestComponent reload={reload} lastLoadedAt={lastLoadedAt} staleMs={staleMs} />);

    expect(reload).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('calls reload when document visibility changes to visible and data is stale', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    const staleMs = 120000;
    const lastLoadedAt = now - 200000;

    document.visibilityState = 'hidden';
    render(<TestComponent reload={reload} lastLoadedAt={lastLoadedAt} staleMs={staleMs} />);

    // While hidden, visibilitychange does not trigger reload
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(reload).not.toHaveBeenCalled();

    // Now switch to visible
    document.visibilityState = 'visible';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload when data is fresh', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    const staleMs = 120000;
    const lastLoadedAt = now - 30000; // only 30s ago

    render(<TestComponent reload={reload} lastLoadedAt={lastLoadedAt} staleMs={staleMs} />);

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(reload).not.toHaveBeenCalled();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reload while isLoading is true', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    const staleMs = 120000;
    const lastLoadedAt = now - 300000;

    render(
      <TestComponent
        reload={reload}
        lastLoadedAt={lastLoadedAt}
        staleMs={staleMs}
        isLoading={true}
      />
    );

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reload if lastLoadedAt is null or undefined', () => {
    const reload = vi.fn();

    render(<TestComponent reload={reload} lastLoadedAt={null} />);

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(reload).not.toHaveBeenCalled();
  });

  it('debounces rapid simultaneous focus and visibilitychange events', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    const staleMs = 120000;
    const lastLoadedAt = now - 200000;

    render(<TestComponent reload={reload} lastLoadedAt={lastLoadedAt} staleMs={staleMs} />);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('cleans up event listeners on unmount', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    const staleMs = 120000;
    const lastLoadedAt = now - 200000;

    const { unmount } = render(
      <TestComponent reload={reload} lastLoadedAt={lastLoadedAt} staleMs={staleMs} />
    );

    unmount();

    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(reload).not.toHaveBeenCalled();
  });

  it('supports options object argument', () => {
    const reload = vi.fn();
    const now = 1000000;
    vi.setSystemTime(now);

    function OptionsComponent(props) {
      useRefetchOnFocus(props);
      return null;
    }

    render(
      <OptionsComponent
        reload={reload}
        lastLoadedAt={now - 200000}
        staleMs={60000}
        isLoading={false}
      />
    );

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(reload).toHaveBeenCalledTimes(1);
  });
});
