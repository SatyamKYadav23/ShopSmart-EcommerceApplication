import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import CategoryBar from './CategoryBar';
import Footer from './Footer';
import ScrollToTop from './ScrollToTop';
import ErrorBoundary from '../ErrorBoundary';

export default function AppLayout() {
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Skip to main content link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-50 px-4 py-2 bg-indigo-600 text-white font-medium rounded-xl shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
      >
        Skip to main content
      </a>

      <ScrollToTop />
      <Navbar />
      <CategoryBar />

      <main id="main-content" className="flex-1 min-h-[calc(100vh-20rem)] flex flex-col">
        <ErrorBoundary location={location}>
          <Outlet />
        </ErrorBoundary>
      </main>

      <Footer />
    </div>
  );
}
