import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import {
  getProducts,
  getProduct,
  getBrands,
  createProduct,
  updateProduct,
  deactivateProduct,
} from './products';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('products API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getProducts', () => {
    it('sends GET /products with clean params', async () => {
      apiClient.get.mockResolvedValueOnce({ data: { content: [] } });
      await getProducts({ q: 'test', categoryId: null, page: 0 });
      expect(apiClient.get).toHaveBeenCalledWith('/products', {
        params: { q: 'test', page: 0 },
      });
    });
  });

  describe('getProduct', () => {
    it('sends GET /products/:id', async () => {
      apiClient.get.mockResolvedValueOnce({ data: { id: 1 } });
      await getProduct(1);
      expect(apiClient.get).toHaveBeenCalledWith('/products/1');
    });
  });

  describe('getBrands', () => {
    it('sends GET /products/brands with optional categoryId', async () => {
      apiClient.get.mockResolvedValueOnce({ data: ['BrandA'] });
      await getBrands(5);
      expect(apiClient.get).toHaveBeenCalledWith('/products/brands', {
        params: { categoryId: 5 },
      });
    });
  });

  describe('createProduct', () => {
    it('sends POST /products with body', async () => {
      const body = { name: 'New Prod', price: 99 };
      apiClient.post.mockResolvedValueOnce({ data: { id: 10, ...body } });
      const result = await createProduct(body);
      expect(apiClient.post).toHaveBeenCalledWith('/products', body);
      expect(result).toEqual({ id: 10, ...body });
    });
  });

  describe('updateProduct', () => {
    it('sends PUT /products/:id with body', async () => {
      const body = { name: 'Updated Prod', price: 120 };
      apiClient.put.mockResolvedValueOnce({ data: { id: 10, ...body } });
      const result = await updateProduct(10, body);
      expect(apiClient.put).toHaveBeenCalledWith('/products/10', body);
      expect(result).toEqual({ id: 10, ...body });
    });
  });

  describe('deactivateProduct', () => {
    it('sends DELETE /products/:id', async () => {
      apiClient.delete.mockResolvedValueOnce({ data: undefined });
      await deactivateProduct(10);
      expect(apiClient.delete).toHaveBeenCalledWith('/products/10');
    });
  });
});
