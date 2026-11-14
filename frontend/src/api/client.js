import axios from 'axios';
import { TOKEN_KEY } from '../utils/constants';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const config = error?.config;
    const url = config?.url || '';
    const authHeader = config?.headers
      ? typeof config.headers.get === 'function'
        ? config.headers.get('Authorization') || config.headers.get('authorization')
        : config.headers.Authorization || config.headers.authorization
      : null;
    const hasAuthHeader = Boolean(authHeader);
    const isAuthEndpoint =
      url.includes('/auth/login') || url.includes('/auth/register');

    if (error?.response?.status === 401 && hasAuthHeader && !isAuthEndpoint) {
      localStorage.removeItem(TOKEN_KEY);
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
