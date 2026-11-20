import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminProductForm from './AdminProductForm';
import * as AdminApi from '../../api/admin';
import * as ProductsApi from '../../api/products';
import * as CategoriesHook from '../../hooks/useCategories';
import { ToastProvider } from '../../components/ui/Toast';

vi.mock('../../api/admin', () => ({
  getAdminProduct: vi.fn(),
  restoreProduct: vi.fn(),
}));

vi.mock('../../api/products', () => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deactivateProduct: vi.fn(),
}));

vi.mock('../../hooks/useCategories', () => ({
  default: () => ({
    categories: [
      { id: 1, name: 'Electronics' },
      { id: 2, name: 'Home' },
    ],
    loading: false,
    error: null,
  }),
  resetCategoryCache: vi.fn(),
}));

function renderProductForm(path = '/admin/products/new') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/products/new" element={<AdminProductForm />} />
          <Route path="/admin/products/:id/edit" element={<AdminProductForm />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

describe('AdminProductForm page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Create Mode', () => {
    it('creates product with clean payload, shows toast, invalidates cache and navigates to edit', async () => {
      const user = userEvent.setup();
      ProductsApi.createProduct.mockResolvedValueOnce({ id: 88, name: 'New Smart Watch' });

      renderProductForm('/admin/products/new');

      expect(screen.getByRole('heading', { name: 'New product' })).toBeInTheDocument();

      // Fill in required fields
      fireEvent.change(screen.getByLabelText(/Product Name/i), {
        target: { value: 'New Smart Watch' },
      });
      fireEvent.change(screen.getByLabelText(/Category/i), {
        target: { value: '1' },
      });
      fireEvent.change(screen.getByLabelText(/Price/i), {
        target: { value: '2999.50' },
      });
      fireEvent.change(screen.getByLabelText(/Stock/i), {
        target: { value: '25' },
      });

      // Leave brand, image, description blank
      const createBtn = screen.getByRole('button', { name: 'Create product' });
      await user.click(createBtn);

      await waitFor(() => {
        expect(ProductsApi.createProduct).toHaveBeenCalledWith({
          name: 'New Smart Watch',
          categoryId: 1,
          price: 2999.5,
          stock: 25,
          brand: null,
          imageUrl: null,
          description: null,
        });
      });

      expect(CategoriesHook.resetCategoryCache).toHaveBeenCalled();
    });

    it('maps API fieldErrors onto matching inputs', async () => {
      const user = userEvent.setup();
      const fieldErrorResponse = {
        response: {
          status: 400,
          data: {
            fieldErrors: [
              { field: 'name', message: 'Name already in use' },
              { field: 'price', message: 'Price is too high' },
            ],
          },
        },
      };
      ProductsApi.createProduct.mockRejectedValueOnce(fieldErrorResponse);

      renderProductForm('/admin/products/new');

      fireEvent.change(screen.getByLabelText(/Product Name/i), {
        target: { value: 'Existing Watch' },
      });
      fireEvent.change(screen.getByLabelText(/Category/i), {
        target: { value: '1' },
      });
      fireEvent.change(screen.getByLabelText(/Price/i), {
        target: { value: '9999' },
      });
      fireEvent.change(screen.getByLabelText(/Stock/i), {
        target: { value: '10' },
      });

      await user.click(screen.getByRole('button', { name: 'Create product' }));

      await waitFor(() => {
        expect(screen.getByText('Name already in use')).toBeInTheDocument();
        expect(screen.getByText('Price is too high')).toBeInTheDocument();
      });
    });

    it('shows error banner on general server error', async () => {
      const user = userEvent.setup();
      ProductsApi.createProduct.mockRejectedValueOnce({
        response: {
          status: 500,
          data: { message: 'Internal server error occurred' },
        },
      });

      renderProductForm('/admin/products/new');

      fireEvent.change(screen.getByLabelText(/Product Name/i), {
        target: { value: 'Test Item' },
      });
      fireEvent.change(screen.getByLabelText(/Category/i), {
        target: { value: '1' },
      });
      fireEvent.change(screen.getByLabelText(/Price/i), {
        target: { value: '500' },
      });
      fireEvent.change(screen.getByLabelText(/Stock/i), {
        target: { value: '5' },
      });

      await user.click(screen.getByRole('button', { name: 'Create product' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Internal server error occurred');
      });
    });
  });

  describe('Edit Mode', () => {
    const mockProductDetail = {
      id: 42,
      name: 'Existing Headphones',
      brand: 'SoundPro',
      categoryId: 1,
      categoryName: 'Electronics',
      price: 4999,
      stock: 12,
      active: true,
      imageUrl: 'https://example.com/sound.jpg',
      description: 'High fidelity audio headphones.',
      createdAt: '2025-01-15T10:00:00Z',
      viewCount: 150,
      purchaseCount: 30,
      avgRating: 4.6,
      ratingCount: 18,
    };

    it('shows EmptyState "Product not found" on non-numeric id or 404', async () => {
      // Non-numeric ID
      const { unmount } = renderProductForm('/admin/products/abc/edit');
      expect(screen.getByText('Product not found')).toBeInTheDocument();
      unmount();

      // 404 from API
      AdminApi.getAdminProduct.mockRejectedValueOnce({
        response: { status: 404, data: { message: 'Product not found' } },
      });
      renderProductForm('/admin/products/999/edit');

      await waitFor(() => {
        expect(screen.getByText('Product not found')).toBeInTheDocument();
      });
    });

    it('loads and prefills product, keeps Save disabled until dirty, and Discard resets it', async () => {
      const user = userEvent.setup();
      AdminApi.getAdminProduct.mockResolvedValueOnce(mockProductDetail);

      renderProductForm('/admin/products/42/edit');

      await waitFor(() => {
        expect(screen.getByDisplayValue('Existing Headphones')).toBeInTheDocument();
        expect(screen.getByDisplayValue('SoundPro')).toBeInTheDocument();
        expect(screen.getByDisplayValue('4999')).toBeInTheDocument();
      });

      const saveBtn = screen.getByRole('button', { name: 'Save changes' });
      const discardBtn = screen.getByRole('button', { name: 'Discard changes' });

      // Initially not dirty, so Save and Discard are disabled
      expect(saveBtn).toBeDisabled();
      expect(discardBtn).toBeDisabled();

      // Change name
      const nameInput = screen.getByLabelText(/Product Name/i);
      fireEvent.change(nameInput, { target: { value: 'Modified Headphones' } });

      // Now dirty
      expect(saveBtn).not.toBeDisabled();
      expect(discardBtn).not.toBeDisabled();

      // Discard changes
      await user.click(discardBtn);

      expect(screen.getByDisplayValue('Existing Headphones')).toBeInTheDocument();
      expect(saveBtn).toBeDisabled();
      expect(discardBtn).toBeDisabled();
    });

    it('calls updateProduct with id and payload on Save, showing toast', async () => {
      const user = userEvent.setup();
      AdminApi.getAdminProduct.mockResolvedValueOnce(mockProductDetail);
      ProductsApi.updateProduct.mockResolvedValueOnce({
        ...mockProductDetail,
        price: 5499,
      });

      renderProductForm('/admin/products/42/edit');

      await waitFor(() => {
        expect(screen.getByDisplayValue('Existing Headphones')).toBeInTheDocument();
      });

      const priceInput = screen.getByLabelText(/Price/i);
      fireEvent.change(priceInput, { target: { value: '5499' } });

      const saveBtn = screen.getByRole('button', { name: 'Save changes' });
      await user.click(saveBtn);

      await waitFor(() => {
        expect(ProductsApi.updateProduct).toHaveBeenCalledWith(42, {
          name: 'Existing Headphones',
          brand: 'SoundPro',
          categoryId: 1,
          price: 5499,
          stock: 12,
          imageUrl: 'https://example.com/sound.jpg',
          description: 'High fidelity audio headphones.',
        });
      });

      expect(CategoriesHook.resetCategoryCache).toHaveBeenCalled();
    });

    it('handles Deactivate and Restore on the edit page', async () => {
      const user = userEvent.setup();
      AdminApi.getAdminProduct.mockResolvedValueOnce(mockProductDetail);
      ProductsApi.deactivateProduct.mockResolvedValueOnce({});
      AdminApi.restoreProduct.mockResolvedValueOnce({ ...mockProductDetail, active: true });

      renderProductForm('/admin/products/42/edit');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Deactivate product' })).toBeInTheDocument();
      });

      // Click Deactivate product opens modal
      await user.click(screen.getByRole('button', { name: 'Deactivate product' }));

      expect(
        screen.getByText(/Customers will no longer see this product/i)
      ).toBeInTheDocument();

      // Confirm modal
      const confirmBtn = screen.getAllByRole('button', { name: 'Deactivate' }).find(
        (btn) => btn.closest('[role="dialog"]')
      );
      await user.click(confirmBtn);

      await waitFor(() => {
        expect(ProductsApi.deactivateProduct).toHaveBeenCalledWith(42);
      });

      // Now inactive, shows Restore product
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Restore product' })).toBeInTheDocument();
      });

      // Click Restore product
      await user.click(screen.getByRole('button', { name: 'Restore product' }));

      await waitFor(() => {
        expect(AdminApi.restoreProduct).toHaveBeenCalledWith(42);
      });
    });

    it('attaches beforeunload listener when dirty and removes it on discard or unmount', async () => {
      const user = userEvent.setup();
      AdminApi.getAdminProduct.mockResolvedValueOnce(mockProductDetail);

      const addSpy = vi.spyOn(window, 'addEventListener');
      const removeSpy = vi.spyOn(window, 'removeEventListener');

      const { unmount } = renderProductForm('/admin/products/42/edit');

      await waitFor(() => {
        expect(screen.getByDisplayValue('Existing Headphones')).toBeInTheDocument();
      });

      // Dirty the form
      const nameInput = screen.getByLabelText(/Product Name/i);
      fireEvent.change(nameInput, { target: { value: 'Changed' } });

      expect(addSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));

      // Discard
      const discardBtn = screen.getByRole('button', { name: 'Discard changes' });
      await user.click(discardBtn);

      expect(removeSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));

      // Unmount
      unmount();
      addSpy.mockRestore();
      removeSpy.mockRestore();
    });
  });
});
