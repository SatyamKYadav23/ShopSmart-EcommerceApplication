import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getCategories } from '../../api/categories';

const currentYear = new Date().getFullYear();

export default function Footer() {
  const { user, isAuthenticated } = useAuth();
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let ignore = false;
    getCategories()
      .then((data) => {
        if (!ignore && Array.isArray(data)) {
          setCategories(data.slice(0, 4));
        }
      })
      .catch(() => {
        // Fallback or leave empty
      });
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg p-0.5"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-2xs">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900">
                ShopSmart
              </span>
            </Link>
            <p className="text-sm text-slate-500 leading-relaxed max-w-sm">
              Shopping that knows you. Discover personalized picks, authentic
              reviews, and seamless checkout.
            </p>
          </div>

          {/* Shop Column */}
          <div>
            <h4 className="text-sm font-semibold text-slate-900 tracking-wider uppercase mb-3">
              Shop
            </h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link
                  to="/products"
                  className="hover:text-indigo-600 transition-colors"
                >
                  All Products
                </Link>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/products?categoryId=${cat.id}`}
                    className="hover:text-indigo-600 transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account Column */}
          <div>
            <h4 className="text-sm font-semibold text-slate-900 tracking-wider uppercase mb-3">
              Account
            </h4>
            <ul className="space-y-2 text-sm text-slate-600">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link
                      to="/orders"
                      className="hover:text-indigo-600 transition-colors"
                    >
                      Orders
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/wishlist"
                      className="hover:text-indigo-600 transition-colors"
                    >
                      Wishlist
                    </Link>
                  </li>
                  {user?.role === 'ADMIN' && (
                    <li>
                      <Link
                        to="/admin"
                        className="hover:text-indigo-600 transition-colors font-medium text-indigo-600"
                      >
                        Admin Dashboard
                      </Link>
                    </li>
                  )}
                </>
              ) : (
                <>
                  <li>
                    <Link
                      to="/login"
                      className="hover:text-indigo-600 transition-colors"
                    >
                      Log in
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/register"
                      className="hover:text-indigo-600 transition-colors"
                    >
                      Create account
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/login"
                      className="hover:text-indigo-600 transition-colors"
                    >
                      Orders
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/login"
                      className="hover:text-indigo-600 transition-colors"
                    >
                      Wishlist
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Help Column */}
          <div>
            <h4 className="text-sm font-semibold text-slate-900 tracking-wider uppercase mb-3">
              Help
            </h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/" className="hover:text-indigo-600 transition-colors">
                  Shipping & Delivery
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-indigo-600 transition-colors">
                  Returns & Refunds
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-indigo-600 transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-indigo-600 transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright line */}
        <div className="border-t border-slate-100 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© {currentYear} ShopSmart. All rights reserved.</p>
          <div className="flex gap-4">
            <Link to="/" className="hover:text-indigo-600 transition-colors">
              Privacy Policy
            </Link>
            <Link to="/" className="hover:text-indigo-600 transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
