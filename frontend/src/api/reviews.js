import apiClient from './client';

export async function getReviews(productId, page = 0, size = 5) {
  const response = await apiClient.get(`/products/${productId}/reviews`, {
    params: { page, size },
  });
  return response.data;
}

export async function getMyReview(productId) {
  const response = await apiClient.get('/reviews/mine', {
    params: { productId },
  });
  if (response.status === 204 || !response.data) {
    return null;
  }
  return response.data;
}

export async function createReview(productId, { rating, comment }) {
  const response = await apiClient.post(`/products/${productId}/reviews`, {
    rating,
    comment,
  });
  return response.data;
}

export async function updateReview(reviewId, { rating, comment }) {
  const response = await apiClient.put(`/reviews/${reviewId}`, {
    rating,
    comment,
  });
  return response.data;
}
