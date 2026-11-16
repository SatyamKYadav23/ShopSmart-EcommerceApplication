import apiClient from './client';

export async function placeOrder({
  paymentMethod,
  shippingName,
  shippingPhone,
  shippingAddress,
}) {
  const response = await apiClient.post('/orders', {
    paymentMethod,
    shippingName,
    shippingPhone,
    shippingAddress,
  });
  return response.data;
}

export async function getOrder(id) {
  const response = await apiClient.get(`/orders/${id}`);
  return response.data;
}

export async function getOrders(page = 0, size = 10) {
  const response = await apiClient.get('/orders', {
    params: { page, size },
  });
  return response.data;
}

export async function cancelOrder(id) {
  const response = await apiClient.post(`/orders/${id}/cancel`);
  return response.data;
}
