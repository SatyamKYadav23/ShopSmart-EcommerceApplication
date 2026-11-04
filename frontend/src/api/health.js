import apiClient from './client';

export const getPing = async () => {
  const response = await apiClient.get('/ping');
  return response.data;
};

