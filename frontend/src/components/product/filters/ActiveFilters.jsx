import React from 'react';
import { X } from 'lucide-react';
import { formatCurrency } from '../../../utils/format';

export default function ActiveFilters({
  filters = {},
  categoryName = '',
  onRemove,
  onClearAll,
  className = '',
}) {
  const chips = [];

  if (filters.q) {
    chips.push({
      key: 'q',
      label: `Search: "${filters.q}"`,
    });
  }

  if (filters.categoryId && categoryName) {
    chips.push({
      key: 'categoryId',
      label: `Category: ${categoryName}`,
    });
  }

  if (filters.brand) {
    chips.push({
      key: 'brand',
      label: `Brand: ${filters.brand}`,
    });
  }

  if (filters.minPrice || filters.maxPrice) {
    let label = 'Price: ';
    if (filters.minPrice && filters.maxPrice) {
      label += `${formatCurrency(filters.minPrice)} – ${formatCurrency(filters.maxPrice)}`;
    } else if (filters.minPrice) {
      label += `Over ${formatCurrency(filters.minPrice)}`;
    } else {
      label += `Under ${formatCurrency(filters.maxPrice)}`;
    }
    chips.push({
      key: 'price',
      label,
    });
  }

  if (filters.minRating) {
    chips.push({
      key: 'minRating',
      label: `${filters.minRating}★ & up`,
    });
  }

  if (chips.length === 0) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 mb-4 ${className}`}>
      <span className="text-xs font-medium text-slate-500">Active filters:</span>
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/80"
        >
          <span>{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemove?.(chip.key)}
            aria-label={`Remove filter ${chip.label}`}
            className="p-0.5 rounded-full hover:bg-indigo-100 text-indigo-500 hover:text-indigo-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded px-1"
      >
        Clear all
      </button>
    </div>
  );
}
