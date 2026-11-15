import apiClient from './client';

export async function getSimilar(productId, limit = 8) {
  const response = await apiClient.get(`/recommendations/similar/${productId}`, {
    params: { limit },
  });
  return response.data;
}
