import apiClient from './client';

export async function getProducts(params = {}) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  }

  const response = await apiClient.get('/products', { params: cleanParams });
  return response.data;
}

export async function getProduct(id) {
  const response = await apiClient.get(`/products/${id}`);
  return response.data;
}

export async function getBrands(categoryId) {
  const params = {};
  if (categoryId !== undefined && categoryId !== null && categoryId !== '') {
    params.categoryId = categoryId;
  }

  const response = await apiClient.get('/products/brands', { params });
  return response.data;
}

export async function createProduct(body) {
  const response = await apiClient.post('/products', body);
  return response.data;
}

export async function updateProduct(id, body) {
  const response = await apiClient.put(`/products/${id}`, body);
  return response.data;
}

export async function deactivateProduct(id) {
  const response = await apiClient.delete(`/products/${id}`);
  return response.data;
}
