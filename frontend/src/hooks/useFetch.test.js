import { renderHook, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import useFetch from './useFetch';

describe('useFetch hook', () => {
  it('fetches data and updates loading and data states', async () => {
    const fetcher = vi.fn().mockResolvedValue({ id: 1, name: 'Item 1' });
    const { result } = renderHook(() => useFetch(fetcher, []));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBe(null);
    expect(result.current.error).toBe(null);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual({ id: 1, name: 'Item 1' });
    expect(result.current.error).toBe(null);
  });

  it('keeps previous data visible while a new request is loading', async () => {
    let resolveFirst;
    let resolveSecond;
    const firstPromise = new Promise((res) => {
      resolveFirst = res;
    });
    const secondPromise = new Promise((res) => {
      resolveSecond = res;
    });

    const fetcher = vi.fn()
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise);

    const { result, rerender } = renderHook(
      ({ id }) => useFetch(() => fetcher(id), [id]),
      { initialProps: { id: 1 } }
    );

    expect(result.current.loading).toBe(true);
    act(() => {
      resolveFirst('first data');
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.data).toBe('first data');
    });

    // Rerender with new dep
    rerender({ id: 2 });
    expect(result.current.loading).toBe(true);
    // previous data stays visible!
    expect(result.current.data).toBe('first data');

    act(() => {
      resolveSecond('second data');
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.data).toBe('second data');
    });
  });

  it('ignores stale response when a slower earlier request finishes after a faster later request', async () => {
    let resolveSlow;
    let resolveFast;
    const slowPromise = new Promise((res) => {
      resolveSlow = res;
    });
    const fastPromise = new Promise((res) => {
      resolveFast = res;
    });

    const fetcher = vi.fn()
      .mockReturnValueOnce(slowPromise)
      .mockReturnValueOnce(fastPromise);

    const { result, rerender } = renderHook(
      ({ id }) => useFetch(() => fetcher(id), [id]),
      { initialProps: { id: 1 } }
    );

    // Trigger request 2
    rerender({ id: 2 });

    // Request 2 finishes first
    act(() => {
      resolveFast('fast data');
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.data).toBe('fast data');
    });

    // Request 1 finishes late
    act(() => {
      resolveSlow('slow data');
    });

    // Data should still be 'fast data', not overwritten by stale response
    expect(result.current.data).toBe('fast data');
  });

  it('reloads when reload is called and clears error', async () => {
    let attempt = 0;
    const fetcher = vi.fn().mockImplementation(() => {
      attempt++;
      if (attempt === 1) {
        return Promise.reject(new Error('Network error'));
      }
      return Promise.resolve({ success: true });
    });

    const { result } = renderHook(() => useFetch(fetcher, []));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeTruthy();
    });

    act(() => {
      result.current.reload();
    });

    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBe(null);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.data).toEqual({ success: true });
      expect(result.current.error).toBe(null);
    });
  });

  it('does nothing when enabled is false, and fetches when enabled becomes true', async () => {
    const fetcher = vi.fn().mockResolvedValue('enabled data');
    const { result, rerender } = renderHook(
      ({ enabled }) => useFetch(fetcher, [], { enabled }),
      { initialProps: { enabled: false } }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toBe(null);
    expect(fetcher).not.toHaveBeenCalled();

    rerender({ enabled: true });
    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.data).toBe('enabled data');
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
