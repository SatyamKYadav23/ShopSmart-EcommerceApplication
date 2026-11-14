import { describe, it, expect } from 'vitest';
import { getErrorMessage, getFieldErrors } from './errors';

describe('errors utility', () => {
  describe('getErrorMessage', () => {
    it('returns the API message for a standard ApiError response', () => {
      const error = {
        response: {
          data: {
            message: 'Invalid credentials provided',
            status: 401,
          },
        },
      };
      expect(getErrorMessage(error)).toBe('Invalid credentials provided');
    });

    it('returns friendly network error message when there is no response', () => {
      const error = new Error('Network Error');
      expect(getErrorMessage(error)).toBe(
        'Cannot reach the server. Please check your connection and try again.'
      );
    });

    it('returns generic fallback message for undefined or unknown error formats', () => {
      expect(getErrorMessage(null)).toBe('Something went wrong. Please try again.');
      expect(getErrorMessage({})).toBe(
        'Cannot reach the server. Please check your connection and try again.'
      );
      expect(getErrorMessage({ response: {} })).toBe(
        'Something went wrong. Please try again.'
      );
      expect(getErrorMessage({ response: { data: {} } })).toBe(
        'Something went wrong. Please try again.'
      );
    });
  });

  describe('getFieldErrors', () => {
    it('maps fieldErrors array into an object of field -> message', () => {
      const error = {
        response: {
          data: {
            fieldErrors: [
              { field: 'email', message: 'must be a valid email' },
              { field: 'password', message: 'size must be between 8 and 72' },
            ],
          },
        },
      };
      expect(getFieldErrors(error)).toEqual({
        email: 'must be a valid email',
        password: 'size must be between 8 and 72',
      });
    });

    it('returns empty object when fieldErrors is missing, null or not an array', () => {
      expect(getFieldErrors(null)).toEqual({});
      expect(getFieldErrors({})).toEqual({});
      expect(getFieldErrors({ response: { data: {} } })).toEqual({});
      expect(getFieldErrors({ response: { data: { fieldErrors: null } } })).toEqual({});
    });
  });
});
