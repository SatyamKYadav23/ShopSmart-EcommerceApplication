import React from 'react';
import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import AdminLayout from './components/admin/AdminLayout';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderSuccess from './pages/OrderSuccess';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Wishlist from './pages/Wishlist';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminDashboard from './pages/admin/AdminDashboard';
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

      {/* Admin routes under AdminRoute and AdminLayout (not AppLayout) */}
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route
            path="/admin/products"
            element={<PlaceholderPage title="Products" />}
          />
          <Route
            path="/admin/products/new"
            element={<PlaceholderPage title="New Product" />}
          />
          <Route
            path="/admin/products/:id/edit"
            element={<PlaceholderPage title="Edit Product" />}
          />
          <Route
            path="/admin/orders"
            element={<PlaceholderPage title="Orders" />}
          />
          <Route
            path="/admin/orders/:id"
            element={<PlaceholderPage title="Order Detail" />}
          />
          <Route
            path="/admin/categories"
            element={<PlaceholderPage title="Categories" />}
          />
        </Route>
      </Route>

      {/* Main app layout routes */}
      <Route element={<AppLayout />}>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetail />} />

        {/* Protected customer routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/orders/:id/success" element={<OrderSuccess />} />
        </Route>

        {/* Dev only styleguide */}
        {import.meta.env.DEV && <Route path="/styleguide" element={<Styleguide />} />}

        {/* 404 Not Found catch-all */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
