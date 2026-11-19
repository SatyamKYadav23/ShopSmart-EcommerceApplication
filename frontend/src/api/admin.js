import apiClient from './client';

export async function getAdminStats() {
  const response = await apiClient.get('/admin/stats');
  return response.data;
}
