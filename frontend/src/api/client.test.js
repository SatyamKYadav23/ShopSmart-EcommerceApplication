import { describe, it, expect, beforeEach, vi } from 'vitest';
import apiClient from './client';
import { TOKEN_KEY } from '../utils/constants';

describe('apiClient response interceptor', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('removes token and dispatches auth:unauthorized event on 401 for normal authenticated requests', async () => {
    localStorage.setItem(TOKEN_KEY, 'valid-token');
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const rejectedHandler = apiClient.interceptors.response.handlers[0].rejected;

    const error = {
      response: { status: 401 },
      config: {
        url: '/products',
        headers: {
          Authorization: 'Bearer valid-token',
        },
      },
    };

    await expect(rejectedHandler(error)).rejects.toEqual(error);

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    const eventArg = dispatchSpy.mock.calls[0][0];
    expect(eventArg.type).toBe('auth:unauthorized');
  });

  it('does NOT remove token or dispatch auth:unauthorized on 401 from /auth/login', async () => {
    localStorage.setItem(TOKEN_KEY, 'existing-token');
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const rejectedHandler = apiClient.interceptors.response.handlers[0].rejected;

    const error = {
      response: { status: 401 },
      config: {
        url: '/auth/login',
        headers: {
          Authorization: 'Bearer existing-token',
        },
      },
    };

    await expect(rejectedHandler(error)).rejects.toEqual(error);

    expect(localStorage.getItem(TOKEN_KEY)).toBe('existing-token');
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it('does NOT remove token or dispatch event when 401 response had no Authorization header', async () => {
    localStorage.setItem(TOKEN_KEY, 'existing-token');
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const rejectedHandler = apiClient.interceptors.response.handlers[0].rejected;

    const error = {
      response: { status: 401 },
      config: {
        url: '/products',
        headers: {},
      },
    };

    await expect(rejectedHandler(error)).rejects.toEqual(error);

    expect(localStorage.getItem(TOKEN_KEY)).toBe('existing-token');
    expect(dispatchSpy).not.toHaveBeenCalled();
  });
});
