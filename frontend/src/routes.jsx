import React from 'react';
import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import PlaceholderPage from './pages/PlaceholderPage';
import NotFound from './pages/NotFound';
import Styleguide from './pages/Styleguide';
import ProtectedRoute from './components/routing/ProtectedRoute';
import AdminRoute from './components/routing/AdminRoute';
import GuestOnlyRoute from './components/routing/GuestOnlyRoute';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Guest only auth routes */}
      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Main app layout routes */}
      <Route element={<AppLayout />}>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route
          path="/products"
          element={<PlaceholderPage title="Products" phase="Phase 7" />}
        />
        <Route
          path="/products/:id"
          element={<PlaceholderPage title="Product Details" phase="Phase 7" />}
        />

        {/* Protected customer routes */}
        <Route element={<ProtectedRoute />}>
          <Route
            path="/cart"
            element={<PlaceholderPage title="Cart" phase="Phase 9" />}
          />
          <Route
            path="/checkout"
            element={<PlaceholderPage title="Checkout" phase="Phase 9" />}
          />
          <Route
            path="/wishlist"
            element={<PlaceholderPage title="Wishlist" phase="Phase 8" />}
          />
          <Route
            path="/orders"
            element={<PlaceholderPage title="My Orders" phase="Phase 9" />}
          />
          <Route
            path="/orders/:id"
            element={<PlaceholderPage title="Order Details" phase="Phase 9" />}
          />
          <Route
            path="/orders/:id/success"
            element={<PlaceholderPage title="Order Confirmed" phase="Phase 9" />}
          />
        </Route>

        {/* Admin only routes */}
        <Route element={<AdminRoute />}>
          <Route
            path="/admin"
            element={<PlaceholderPage title="Admin Dashboard" phase="Phase 10" />}
          />
          <Route
            path="/admin/products"
            element={<PlaceholderPage title="Admin Products" phase="Phase 10" />}
          />
          <Route
            path="/admin/orders"
            element={<PlaceholderPage title="Admin Orders" phase="Phase 10" />}
          />
        </Route>

        {/* Dev only styleguide */}
        {import.meta.env.DEV && <Route path="/styleguide" element={<Styleguide />} />}

        {/* 404 Not Found catch-all */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
