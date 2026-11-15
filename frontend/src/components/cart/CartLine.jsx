import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Package } from 'lucide-react';
import Card from '../ui/Card';
import PriceTag from '../ui/PriceTag';
import QuantityStepper from '../ui/QuantityStepper';
import cn from '../../utils/cn';

export default function CartLine({
  item,
  onQuantityChange,
  onRemove,
  pending = false,
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  if (!item || !item.product) return null;

  const { id, product, quantity, lineTotal } = item;
  const stock = product.stock ?? 0;
  const isInvalid = quantity > stock;
  const isLowStock = stock >= 1 && stock <= 5 && !isInvalid;

  return (
    <Card
      data-testid="cart-line"
      data-invalid={isInvalid ? 'true' : undefined}
      className={cn(
        'p-4 sm:p-5 bg-white rounded-2xl border transition-colors',
        isInvalid ? 'border-red-200 bg-red-50/20' : 'border-slate-100 shadow-2xs',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Thumbnail & Details */}
        <div className="flex items-start gap-4 min-w-0 flex-1">
          <Link
            to={`/products/${product.id}`}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 shrink-0 relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label={product.name}
          >
            {!product.imageUrl || imgError ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400">
                <Package className="w-7 h-7 text-slate-300 mb-0.5" />
                <span className="text-[10px] text-slate-400">No image</span>
              </div>
            ) : (
              <img
                src={product.imageUrl}
                alt={product.name}
                loading="lazy"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            )}
          </Link>

          <div className="min-w-0 flex-1 space-y-1">
            {product.brand && (
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block truncate">
                {product.brand}
              </span>
            )}
            <Link
              to={`/products/${product.id}`}
              className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-2 text-sm sm:text-base leading-snug"
            >
              {product.name}
            </Link>

            <div className="pt-0.5">
              <PriceTag value={product.price} size="sm" className="text-slate-600" />
            </div>

            {/* Stock warning messages */}
            {isInvalid ? (
              <p className="text-xs font-semibold text-red-600 pt-0.5" role="alert">
                Only {stock} available. Please reduce the quantity.
              </p>
            ) : isLowStock ? (
              <p className="text-xs font-medium text-amber-600 pt-0.5">
                Only {stock} left
              </p>
            ) : null}
          </div>
        </div>

        {/* Right: Quantity Stepper, Line Total, Remove Button */}
        <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
          <div className="flex items-center gap-2">
            <QuantityStepper
              value={quantity}
              min={1}
              max={stock > 0 ? stock : 1}
              disabled={pending}
              onChange={(newVal) => onQuantityChange?.(id, newVal)}
            />
          </div>

          <div className="text-right sm:min-w-[90px]">
            <span className="text-xs text-slate-400 block sm:hidden">Total</span>
            <PriceTag value={lineTotal} size="md" className="font-bold text-slate-900" />
          </div>

          <button
            type="button"
            onClick={() => onRemove?.(id)}
            disabled={pending}
            aria-label={`Remove ${product.name} from cart`}
            className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
          >
            <Trash2 className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
}
