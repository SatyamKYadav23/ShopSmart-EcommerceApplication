import React from 'react';
import { Package } from 'lucide-react';
import Card from '../ui/Card';
import { formatCurrency, pluralize } from '../../utils/format';
import cn from '../../utils/cn';

export default function OrderSummary({
  items = [],
  subtotal = 0,
  itemCount = 0,
  children,
  showItems = false,
  className = '',
}) {
  return (
    <Card
      className={cn(
        'p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs space-y-5',
        className
      )}
    >
      <h2 className="text-lg font-bold text-slate-900 tracking-tight">
        Order summary
      </h2>

      {/* Optional compact item list */}
      {showItems && items && items.length > 0 && (
        <div className="space-y-3 pb-4 border-b border-slate-100 max-h-60 overflow-y-auto pr-1">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 text-sm">
              <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                {item.product?.imageUrl ? (
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-5 h-5 text-slate-300" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900 truncate text-xs sm:text-sm">
                  {item.product?.name}
                </p>
                <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
              </div>
              <span className="font-semibold text-slate-900 text-xs sm:text-sm shrink-0">
                {formatCurrency(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Pricing Breakdown */}
      <div className="space-y-3 text-sm">
        <div className="flex justify-between items-center text-slate-600">
          <span>Subtotal ({pluralize(itemCount, 'item')})</span>
          <span className="font-medium text-slate-900">{formatCurrency(subtotal)}</span>
        </div>

        <div className="flex justify-between items-center text-slate-600">
          <span>Delivery</span>
          <span className="font-medium text-emerald-600">Free</span>
        </div>

        <div className="border-t border-slate-200 pt-3" />

        <div className="flex justify-between items-baseline pt-1">
          <span className="text-base font-bold text-slate-900">Total</span>
          <span className="text-xl font-extrabold text-slate-900 tabular-nums">
            {formatCurrency(subtotal)}
          </span>
        </div>
      </div>

      {/* Action area / children */}
      {children && <div className="pt-2 space-y-3">{children}</div>}
    </Card>
  );
}
