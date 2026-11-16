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
