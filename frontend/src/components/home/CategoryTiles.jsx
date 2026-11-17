import React from 'react';
import { Link } from 'react-router-dom';
import {
  Laptop,
  Smartphone,
  Shirt,
  Footprints,
  CookingPot,
  BookOpen,
  Sparkles,
  Dumbbell,
  ShoppingBag,
} from 'lucide-react';
import useCategories from '../../hooks/useCategories';

const ICON_MAP = {
  electronics: Laptop,
  mobiles: Smartphone,
  fashion: Shirt,
  footwear: Footprints,
  'home-kitchen': CookingPot,
  books: BookOpen,
  beauty: Sparkles,
  sports: Dumbbell,
};

function getCategoryIcon(slug) {
  return ICON_MAP[slug] || ShoppingBag;
}

export default function CategoryTiles() {
  const { categories, loading, error } = useCategories();

  if (error) {
    return null;
  }

  return (
    <section aria-labelledby="category-tiles-heading" className="my-10">
      <h2
        id="category-tiles-heading"
        className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mb-6"
      >
        Shop by category
      </h2>

      {loading ? (
        <div
          data-testid="category-tiles-loading"
          className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-slate-100 border border-slate-200/60 p-5 flex flex-col justify-between animate-pulse"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-3 w-16 bg-slate-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => {
            const IconComponent = getCategoryIcon(cat.slug);
            return (
              <Link
                key={cat.id}
                to={`/products?categoryId=${cat.id}`}
                className="group p-5 sm:p-6 rounded-2xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/80 hover:border-indigo-200 transition-all duration-200 shadow-2xs hover:shadow-xs flex flex-col justify-between min-h-[8.5rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <div className="w-10 h-10 rounded-xl bg-white text-indigo-600 flex items-center justify-center shadow-2xs group-hover:scale-110 transition-transform">
                  <IconComponent className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors text-sm sm:text-base">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {cat.productCount} products
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
