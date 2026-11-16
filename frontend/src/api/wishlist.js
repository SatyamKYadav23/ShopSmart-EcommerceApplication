import apiClient from './client';

export async function getWishlistIds() {
  const response = await apiClient.get('/wishlist/ids');
  return response.data;
}

export async function getWishlist() {
  const response = await apiClient.get('/wishlist');
  return response.data;
}

export async function addToWishlist(productId) {
  const response = await apiClient.post(`/wishlist/${productId}`);
  return response.data;
}

export async function removeFromWishlist(productId) {
  const response = await apiClient.delete(`/wishlist/${productId}`);
  return response.data;
}
