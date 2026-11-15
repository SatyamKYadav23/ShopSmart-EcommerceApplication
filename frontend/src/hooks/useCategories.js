import { useState, useEffect } from 'react';
import { getCategories } from '../api/categories';

let categoryCache = null;

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export function _resetCategoryCache() {
  categoryCache = null;
}

export default function useCategories() {
  const [categories, setCategories] = useState(() => categoryCache);
  const [loading, setLoading] = useState(() => !categoryCache);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (categoryCache) {
      return;
    }

    let ignore = false;

    getCategories()
      .then((data) => {
        if (!ignore) {
          categoryCache = data;
          setCategories(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  return { categories: categories || [], loading, error };
}
