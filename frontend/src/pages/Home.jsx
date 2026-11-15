import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Search, ArrowRight } from 'lucide-react';
import Container from '../components/ui/Container';
import useDocumentTitle from '../hooks/useDocumentTitle';

const popularSearches = ['Laptops', 'Shoes', 'Headphones', 'Watches'];

export default function Home() {
  useDocumentTitle('Shopping that knows you');

  return (
    <div className="py-6 sm:py-8 flex-1">
      <Container>
        {/* Hero Banner */}
        <div className="relative rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 text-white p-8 sm:p-12 lg:p-16 text-center shadow-lg overflow-hidden select-none">
          {/* Subtle background glow effects */}
          <div
            aria-hidden="true"
            className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-white/10 blur-3xl pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-violet-400/20 blur-3xl pointer-events-none"
          />

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-xs text-xs sm:text-sm font-medium text-indigo-100 border border-white/20">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Personalized recommendations arrive in Phase 8</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
              Shopping that knows you.
            </h1>

            <p className="text-base sm:text-lg text-indigo-100 leading-relaxed max-w-xl mx-auto">
              Browse curated selections, explore authentic reviews, and enjoy
              intelligent recommendations tailored just for you.
            </p>

            {/* Search Hint & Quick Links */}
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm text-indigo-200 mb-3">
                <Search className="w-3.5 h-3.5 text-indigo-300" />
                <span>Try searching for:</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {popularSearches.map((term) => (
                  <Link
                    key={term}
                    to={`/products?q=${encodeURIComponent(term)}`}
                    className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-medium text-white border border-white/10 transition-colors"
                  >
                    {term}
                  </Link>
                ))}
              </div>
            </div>

            <div className="pt-4">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-indigo-700 hover:bg-slate-50 font-semibold shadow-md hover:shadow-lg transition-all duration-150 text-sm sm:text-base group"
              >
                <span>Explore All Products</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
