import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import Card from '../ui/Card';

function ProductThumbnail({ src, alt }) {
  const [error, setError] = useState(false);

  if (!src || error) {
    return (
      <div
        className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-400"
        aria-hidden="true"
      >
        <Package className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || ''}
      onError={() => setError(true)}
      className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
    />
  );
}

export default function TopProductsList({ products = [] }) {
  const hasProducts = Array.isArray(products) && products.length > 0;

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Top Products
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Best performers by unit sales
          </p>
        </div>
      </div>

      {!hasProducts ? (
        <div className="py-12 text-center text-sm text-slate-500">
          No sales yet
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 -mx-2">
          {products.map((product) => {
            const id = product.productId || product.id;
            return (
              <li key={id}>
                <Link
                  to={`/admin/products/${id}/edit`}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <div className="flex items-center gap-3 min-w-0 pr-4">
                    <ProductThumbnail src={product.imageUrl} alt={product.name} />
                    <span className="text-sm font-medium text-slate-800 group-hover:text-indigo-600 transition-colors truncate">
                      {product.name}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-slate-700 shrink-0 tabular-nums">
                    {product.purchaseCount} sold
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
