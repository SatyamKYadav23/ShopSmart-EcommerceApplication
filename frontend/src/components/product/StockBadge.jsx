import React from 'react';
import Badge from '../ui/Badge';

export default function StockBadge({ stock }) {
  if (stock === 0) {
    return <Badge variant="danger" size="sm">Out of stock</Badge>;
  }

  if (typeof stock === 'number' && stock >= 1 && stock <= 5) {
    return <Badge variant="warning" size="sm">Only {stock} left</Badge>;
  }

  return null;
}
