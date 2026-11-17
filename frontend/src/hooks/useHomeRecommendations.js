import { useAuth } from '../context/AuthContext';
import { getHomeRecommendations } from '../api/recommendations';
import useFetch from './useFetch';

export default function useHomeRecommendations() {
  const { user, status } = useAuth();
  const authKey = status === 'authenticated' && user?.id != null ? user.id : 'guest';
  const enabled = status !== 'loading';

  return useFetch(getHomeRecommendations, [authKey], { enabled });
}
