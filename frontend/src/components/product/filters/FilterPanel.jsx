import React, { useState, useEffect } from 'react';
import { RotateCcw, ChevronDown, ChevronUp, Star } from 'lucide-react';
import Card from '../../ui/Card';
import Button from '../../ui/Button';
import useCategories from '../../../hooks/useCategories';
import { getBrands } from '../../../api/products';
import cn from '../../../utils/cn';

const PRICE_PRESETS = [
  { label: 'Under ₹500', min: '', max: '500' },
  { label: '₹500 - ₹2,000', min: '500', max: '2000' },
  { label: '₹2,000 - ₹10,000', min: '2000', max: '10000' },
  { label: 'Over ₹10,000', min: '10000', max: '' },
];

const RATING_OPTIONS = [
  { label: 'Any rating', value: '' },
  { label: '4 stars & up', value: '4', stars: 4 },
  { label: '3 stars & up', value: '3', stars: 3 },
  { label: '2 stars & up', value: '2', stars: 2 },
];

export default function FilterPanel({
  filters = {},
  onChange,
  onClearAll,
  className = '',
}) {
  const { categories, loading: categoriesLoading } = useCategories();
  const [brands, setBrands] = useState([]);
  const [showAllBrands, setShowAllBrands] = useState(false);

  // Price inputs state
  const [minPriceInput, setMinPriceInput] = useState(filters.minPrice || '');
  const [maxPriceInput, setMaxPriceInput] = useState(filters.maxPrice || '');
  const [priceError, setPriceError] = useState('');

  // Keep local price inputs synced with prop filters during render
  const [prevFilterMin, setPrevFilterMin] = useState(filters.minPrice);
  const [prevFilterMax, setPrevFilterMax] = useState(filters.maxPrice);

  if (filters.minPrice !== prevFilterMin || filters.maxPrice !== prevFilterMax) {
    setPrevFilterMin(filters.minPrice);
    setPrevFilterMax(filters.maxPrice);
    setMinPriceInput(filters.minPrice || '');
    setMaxPriceInput(filters.maxPrice || '');
    setPriceError('');
  }

  // Fetch brands when categoryId changes
  useEffect(() => {
    let ignore = false;
    getBrands(filters.categoryId)
      .then((data) => {
        if (!ignore && Array.isArray(data)) {
          setBrands(data);
          // If the selected brand is not in the new category brand list, clear it
          if (filters.brand && !data.includes(filters.brand)) {
            onChange?.({ brand: '' });
          }
        }
      })
      .catch(() => {
        if (!ignore) {
          setBrands([]);
        }
      });

    return () => {
      ignore = true;
    };
  }, [filters.categoryId, filters.brand, onChange]);

  const handlePriceApply = (e) => {
    e?.preventDefault();
    const minStr = String(minPriceInput).trim();
    const maxStr = String(maxPriceInput).trim();

    const minNum = minStr === '' ? null : Number(minStr);
    const maxNum = maxStr === '' ? null : Number(maxStr);

    if (minNum !== null && (!Number.isInteger(minNum) || minNum < 0)) {
      setPriceError('Min price must be a valid whole number >= 0');
      return;
    }
    if (maxNum !== null && (!Number.isInteger(maxNum) || maxNum < 0)) {
      setPriceError('Max price must be a valid whole number >= 0');
      return;
    }
    if (minNum !== null && maxNum !== null && minNum > maxNum) {
      setPriceError('Min price cannot be greater than max price');
      return;
    }

    setPriceError('');
    onChange?.({
      minPrice: minStr,
      maxPrice: maxStr,
    });
  };

  const handlePresetClick = (preset) => {
    setMinPriceInput(preset.min);
    setMaxPriceInput(preset.max);
    setPriceError('');
    onChange?.({
      minPrice: preset.min,
      maxPrice: preset.max,
    });
  };

  const displayedBrands = showAllBrands ? brands : brands.slice(0, 8);

  return (
    <Card className={cn('p-5 space-y-6 bg-white border-slate-200/80 shadow-xs', className)}>
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">Filters</h2>
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Clear all</span>
        </button>
      </div>

      {/* 1. Category Section */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Category
        </legend>
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          <label className="flex items-center gap-2.5 text-sm text-slate-700 hover:text-slate-900 cursor-pointer">
            <input
              type="radio"
              name="category"
              value=""
              checked={!filters.categoryId}
              onChange={() => onChange?.({ categoryId: '' })}
              className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
            />
            <span>All categories</span>
          </label>

          {categoriesLoading ? (
            <div className="space-y-2 py-1">
              <div className="h-4 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 bg-slate-100 rounded animate-pulse w-3/4" />
            </div>
          ) : (
            categories.map((cat) => (
              <label
                key={cat.id}
                className="flex items-center justify-between gap-2 text-sm text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="radio"
                    name="category"
                    value={cat.id}
                    checked={String(filters.categoryId) === String(cat.id)}
                    onChange={() => onChange?.({ categoryId: String(cat.id) })}
                    className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                  />
                  <span className="truncate">{cat.name}</span>
                </div>
                {cat.productCount !== undefined && (
                  <span className="text-xs text-slate-400 font-mono">
                    ({cat.productCount})
                  </span>
                )}
              </label>
            ))
          )}
        </div>
      </fieldset>

      {/* 2. Brand Section */}
      {brands.length > 0 && (
        <fieldset className="space-y-3 pt-4 border-t border-slate-100">
          <legend className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Brand
          </legend>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 hover:text-slate-900 cursor-pointer">
              <input
                type="radio"
                name="brand"
                value=""
                checked={!filters.brand}
                onChange={() => onChange?.({ brand: '' })}
                className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
              />
              <span>Any brand</span>
            </label>

            {displayedBrands.map((b) => (
              <label
                key={b}
                className="flex items-center gap-2.5 text-sm text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <input
                  type="radio"
                  name="brand"
                  value={b}
                  checked={filters.brand === b}
                  onChange={() => onChange?.({ brand: b })}
                  className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                />
                <span className="truncate">{b}</span>
              </label>
            ))}
          </div>

          {brands.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllBrands((prev) => !prev)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded pt-1"
            >
              {showAllBrands ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show less</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Show all ({brands.length})</span>
                </>
              )}
            </button>
          )}
        </fieldset>
      )}

      {/* 3. Price Range Section */}
      <fieldset className="space-y-3 pt-4 border-t border-slate-100">
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Price Range
        </legend>

        {/* Preset Chips */}
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const isSelected =
              String(filters.minPrice || '') === preset.min &&
              String(filters.maxPrice || '') === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border',
                  isSelected
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Inputs & Apply */}
        <form onSubmit={handlePriceApply} className="space-y-2 pt-1">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-xs text-slate-400 pointer-events-none">
                ₹
              </span>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Min"
                aria-label="Minimum price"
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                className="w-full pl-6 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <span className="text-slate-400 text-xs">–</span>
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-xs text-slate-400 pointer-events-none">
                ₹
              </span>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Max"
                aria-label="Maximum price"
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                className="w-full pl-6 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="px-2.5 py-1 text-xs">
              Apply
            </Button>
          </div>

          {priceError && (
            <p role="alert" className="text-xs text-red-600 font-medium">
              {priceError}
            </p>
          )}
        </form>
      </fieldset>

      {/* 4. Rating Section */}
      <fieldset className="space-y-2.5 pt-4 border-t border-slate-100">
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Customer Rating
        </legend>
        <div className="space-y-1.5">
          {RATING_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-sm text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <input
                type="radio"
                name="rating"
                value={opt.value}
                checked={String(filters.minRating || '') === opt.value}
                onChange={() => onChange?.({ minRating: opt.value })}
                className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
              />
              <span className="flex items-center gap-1.5">
                {opt.stars ? (
                  <>
                    <span className="font-medium text-slate-900">{opt.stars}★ & up</span>
                    <span className="flex items-center text-amber-400">
                      {Array.from({ length: opt.stars }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </span>
                  </>
                ) : (
                  <span>{opt.label}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Clear All Button */}
      <div className="pt-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          fullWidth
          onClick={onClearAll}
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          Clear all filters
        </Button>
      </div>
    </Card>
  );
}
