import React from 'react';
import { Routes, Route } from 'react-router-dom';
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
      <Route path="/" element={<Home />} />

      {/* Guest only routes */}
      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Protected customer routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/orders" element={<PlaceholderPage title="My Orders" />} />
      </Route>

      {/* Protected admin routes */}
      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<PlaceholderPage title="Admin Dashboard" />} />
      </Route>

      {import.meta.env.DEV && <Route path="/styleguide" element={<Styleguide />} />}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
