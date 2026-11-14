import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Sparkles, ShieldCheck, Zap } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Desktop Left Brand Panel */}
      <div className="hidden md:flex md:w-1/2 lg:w-5/12 bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 text-white p-8 lg:p-12 flex-col justify-between relative overflow-hidden select-none">
        {/* Subtle background decoration */}
        <div
          aria-hidden="true"
          className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-violet-400/20 blur-3xl pointer-events-none"
        />

        {/* Top: Wordmark & Tagline */}
        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-white group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-lg p-1"
          >
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shadow-xs group-hover:bg-white/30 transition-colors">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight">ShopSmart</span>
          </Link>
          <p className="mt-3 text-indigo-100 text-base font-medium">
            Shopping that knows you.
          </p>
        </div>

        {/* Middle: 3 Value Points */}
        <div className="relative z-10 my-12 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-indigo-200 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Personalized Picks</h3>
              <p className="text-xs text-indigo-100 mt-0.5 leading-relaxed">
                Smart recommendations tailored to your taste and browsing history.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-indigo-200 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Safe & Secure</h3>
              <p className="text-xs text-indigo-100 mt-0.5 leading-relaxed">
                Protected authentication and verified customer reviews.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-indigo-200 shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Instant Fulfillment</h3>
              <p className="text-xs text-indigo-100 mt-0.5 leading-relaxed">
                Live inventory tracking and transparent order delivery timelines.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom: Subtle copyright */}
        <div className="relative z-10 text-xs text-indigo-200/80">
          © 2026 ShopSmart Inc. All rights reserved.
        </div>
      </div>

      {/* Right Column (Mobile Header + Form Card) */}
      <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-8 lg:p-12">
        {/* Mobile Header (hidden on md and up) */}
        <div className="md:hidden text-center mb-6 pt-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg p-1"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-xs">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              ShopSmart
            </span>
          </Link>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Shopping that knows you.
          </p>
        </div>

        {/* Form Card */}
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-100 p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
            )}
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
