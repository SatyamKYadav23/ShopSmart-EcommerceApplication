import React, { useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Layers,
  ArrowLeft,
  LogOut,
  Menu,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../ui/Toast';
import Drawer from '../ui/Drawer';
import ErrorBoundary from '../ErrorBoundary';
import { initials } from '../../utils/format';
import cn from '../../utils/cn';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Products', to: '/admin/products', icon: Package, end: false },
  { label: 'Orders', to: '/admin/orders', icon: ShoppingBag, end: false },
  { label: 'Categories', to: '/admin/categories', icon: Layers, end: false },
];

function SidebarContent({ user, onLogout, onItemClick }) {
  const userInitials = initials(user?.name);

  return (
    <div className="flex flex-col h-full justify-between">
      <div>
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-3 py-4 mb-4 border-b border-slate-800">
          <span className="text-xl font-bold tracking-tight text-white">
            ShopSmart
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
            Admin
          </span>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Admin Navigation" className="space-y-1 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onItemClick}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  )
                }
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom section: Back to store & User block */}
      <div className="border-t border-slate-800 pt-4 px-1 space-y-3">
        <Link
          to="/"
          onClick={onItemClick}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Back to store</span>
        </Link>

        {/* User profile & Logout */}
        <div className="bg-slate-800/50 rounded-2xl p-3 border border-slate-700/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-full bg-indigo-600/40 text-indigo-200 border border-indigo-400/30 flex items-center justify-center font-bold text-xs shrink-0"
              aria-hidden="true"
            >
              {userInitials}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {user?.name || 'Admin'}
              </div>
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                {user?.role || 'ADMIN'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Logout"
            title="Logout"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const toast = useToast();

  const handleLogout = () => {
    logout();
    setDrawerOpen(false);
    toast.info('You have been logged out.');
  };

  const handleLinkClick = () => {
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Skip to main content link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-50 px-4 py-2 bg-indigo-600 text-white font-medium rounded-xl shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
      >
        Skip to main content
      </a>

      {/* Slim Top Bar on Mobile (< lg) */}
      <header className="lg:hidden sticky top-0 z-30 bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-white">
              ShopSmart
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              Admin
            </span>
          </div>
        </div>
        <Link
          to="/"
          className="text-xs font-medium text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800 transition-colors"
        >
          Back to store
        </Link>
      </header>

      {/* Desktop Fixed Left Sidebar (lg and up) */}
      <aside
        aria-label="Admin Sidebar"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-slate-900 text-slate-200 border-r border-slate-800 p-4"
      >
        <SidebarContent
          user={user}
          onLogout={handleLogout}
          onItemClick={handleLinkClick}
        />
      </aside>

      {/* Mobile Drawer (< lg) */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Admin Menu"
        className="bg-slate-900 text-slate-200 p-0"
      >
        <div className="p-4 h-full bg-slate-900">
          <SidebarContent
            user={user}
            onLogout={handleLogout}
            onItemClick={handleLinkClick}
          />
        </div>
      </Drawer>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64">
        <main
          id="main-content"
          className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8"
        >
          <ErrorBoundary location={location}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
