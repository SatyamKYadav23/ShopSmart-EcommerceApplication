import { useEffect } from 'react';

export default function useDocumentTitle(title) {
  useEffect(() => {
    if (title) {
      if (title.startsWith('ShopSmart - ')) {
        document.title = title;
      } else {
        document.title = `${title} - ShopSmart`;
      }
    } else {
      document.title = 'ShopSmart';
    }
  }, [title]);
}
