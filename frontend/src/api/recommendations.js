import apiClient from './client';

export async function getHomeRecommendations() {
  const response = await apiClient.get('/recommendations/home');
  return response.data;
}

export async function getTrending(limit = 12) {
  const response = await apiClient.get('/recommendations/trending', {
    params: { limit },
  });
  return response.data;
}

export async function getNewArrivals(limit = 12) {
  const response = await apiClient.get('/recommendations/new-arrivals', {
    params: { limit },
  });
  return response.data;
}

export async function getSimilar(productId, limit = 8) {
  const response = await apiClient.get(`/recommendations/similar/${productId}`, {
    params: { limit },
  });
  return response.data;
}
