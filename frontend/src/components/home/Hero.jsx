import React from 'react';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';

export default function Hero() {
  const { user, isAuthenticated } = useAuth();
  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'there';

  return (
    <div className="relative rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 text-white p-8 sm:p-12 lg:p-16 text-center shadow-lg overflow-hidden select-none">
      {/* Decorative blurred background shapes with pure CSS */}
      <div
        aria-hidden="true"
        className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-white/10 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-violet-400/20 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 max-w-2xl mx-auto space-y-6">
        {isAuthenticated ? (
          <>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Welcome back, {firstName}
            </h1>
            <p className="text-base sm:text-lg text-indigo-100 leading-relaxed max-w-xl mx-auto">
              Fresh picks based on what you browse, save and buy.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <Button
                to="/products"
                size="lg"
                className="w-full sm:w-auto bg-white text-indigo-700 hover:bg-indigo-50 border-transparent shadow-md font-semibold px-6 py-3"
              >
                Browse all products
              </Button>
              <Button
                to="/orders"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto bg-white/15 hover:bg-white/25 text-white border-white/20 backdrop-blur-xs font-semibold px-6 py-3"
              >
                My orders
              </Button>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Shopping that knows you.
            </h1>
            <p className="text-base sm:text-lg text-indigo-100 leading-relaxed max-w-xl mx-auto">
              Discover products picked for you, with honest reviews and easy returns.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <Button
                to="/products"
                size="lg"
                className="w-full sm:w-auto bg-white text-indigo-700 hover:bg-indigo-50 border-transparent shadow-md font-semibold px-6 py-3"
              >
                Shop now
              </Button>
              <Button
                to="/register"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto bg-white/15 hover:bg-white/25 text-white border-white/20 backdrop-blur-xs font-semibold px-6 py-3"
              >
                Create account
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
