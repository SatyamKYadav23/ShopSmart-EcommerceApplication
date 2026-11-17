import apiClient from './client';

export async function sendEvent(productId, type) {
  const response = await apiClient.post('/events', { productId, type });
  return response.data;
}
