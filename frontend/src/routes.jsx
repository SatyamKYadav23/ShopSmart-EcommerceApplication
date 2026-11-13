import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Styleguide from './pages/Styleguide';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      {import.meta.env.DEV && <Route path="/styleguide" element={<Styleguide />} />}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}


