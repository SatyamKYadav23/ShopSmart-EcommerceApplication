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
