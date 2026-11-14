import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, Lock, Mail } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage, getFieldErrors } from '../utils/errors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.title = 'Log in - ShopSmart';
  }, []);

  const validateField = (field, val) => {
    if (field === 'email') {
      if (!val.trim()) return 'Email is required';
      if (!EMAIL_REGEX.test(val.trim())) return 'Please enter a valid email address';
    }
    if (field === 'password') {
      if (!val) return 'Password is required';
      if (val.length < 8 || val.length > 72) return 'Password must be between 8 and 72 characters';
    }
    return '';
  };

  const handleBlur = (field) => {
    const val = field === 'email' ? email : password;
    const err = validateField(field, val);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const emailErr = validateField('email', email);
    const passwordErr = validateField('password', password);

    const newErrors = {};
    if (emailErr) newErrors.email = emailErr;
    if (passwordErr) newErrors.password = passwordErr;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      if (emailErr) {
        emailRef.current?.focus();
      } else if (passwordErr) {
        passwordRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const res = await login(email.trim(), password);
      const firstName = res?.user?.name ? res.user.name.trim().split(' ')[0] : 'there';
      toast.success(`Welcome back, ${firstName}!`);

      const fromState = location.state?.from;
      const destination = fromState
        ? `${fromState.pathname || ''}${fromState.search || ''}` || '/'
        : '/';

      navigate(destination, { replace: true });
    } catch (err) {
      const fieldErrs = getFieldErrors(err);
      if (Object.keys(fieldErrs).length > 0) {
        setErrors(fieldErrs);
      }

      if (err?.response?.status === 401) {
        setServerError('Invalid email or password');
      } else {
        setServerError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    setEmail('demo@shopsmart.com');
    setPassword('Demo@123');
    setErrors({});
    setServerError('');
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your account to view your cart, orders, and saved picks."
    >
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm mb-5 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-medium leading-snug">{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <Input
            ref={emailRef}
            id="login-email"
            label="Email Address"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => handleBlur('email')}
            error={errors.email}
            leftIcon={<Mail className="w-4 h-4" />}
          />
        </div>

        <div>
          <Input
            ref={passwordRef}
            id="login-password"
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => handleBlur('password')}
            error={errors.password}
            leftIcon={<Lock className="w-4 h-4" />}
          />
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            loading={loading}
            disabled={loading}
          >
            Sign in
          </Button>
        </div>
      </form>

      {import.meta.env.DEV && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            fullWidth
            onClick={handleFillDemo}
          >
            Use demo account
          </Button>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-slate-500">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-medium text-indigo-600 hover:text-indigo-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}
