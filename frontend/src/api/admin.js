import apiClient from './client';

export async function getAdminStats() {
  const response = await apiClient.get('/admin/stats');
  return response.data;
}

export async function getAdminProducts(params = {}) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  }

  const response = await apiClient.get('/admin/products', { params: cleanParams });
  return response.data;
}

export async function getAdminProduct(id) {
  const response = await apiClient.get(`/admin/products/${id}`);
  return response.data;
}

export async function restoreProduct(id) {
  const response = await apiClient.post(`/admin/products/${id}/restore`);
  return response.data;
}
