import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import Card from '../ui/Card';
import OrderStatusBadge from './OrderStatusBadge';
import { formatCurrency, formatDateTime, pluralize } from '../../utils/format';
import cn from '../../utils/cn';

export default function OrderCard({ order, className = '' }) {
  if (!order) return null;

  return (
    <Card
      className={cn(
        'p-5 sm:p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs hover:shadow-xs transition-shadow duration-150',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              Order #{order.id}
            </h3>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Placed on {formatDateTime(order.createdAt)}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="text-xs text-slate-500">
            {pluralize(order.itemCount, 'item')}
          </p>
          <p className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums">
            {formatCurrency(order.totalAmount)}
          </p>
        </div>
      </div>

      <div className="pt-4 flex items-center justify-end">
        <Link
          to={`/orders/${order.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition-colors duration-150 group"
        >
          <span>View details</span>
          <ChevronRight className="w-4 h-4 text-indigo-500 group-hover:translate-x-0.5 transition-transform duration-150" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
