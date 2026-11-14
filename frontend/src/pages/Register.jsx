import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, User } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage, getFieldErrors } from '../utils/errors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Create account - ShopSmart';
  }, []);

  const validateField = (field, val, currentPassword = password) => {
    if (field === 'name') {
      if (!val.trim()) return 'Name is required';
      if (val.trim().length > 100) return 'Name cannot exceed 100 characters';
    }
    if (field === 'email') {
      if (!val.trim()) return 'Email is required';
      if (!EMAIL_REGEX.test(val.trim())) return 'Please enter a valid email address';
    }
    if (field === 'password') {
      if (!val) return 'Password is required';
      if (val.length < 8 || val.length > 72) return 'Password must be between 8 and 72 characters';
    }
    if (field === 'confirmPassword') {
      if (!val) return 'Please confirm your password';
      if (val !== currentPassword) return 'Passwords do not match';
    }
    return '';
  };

  const handleBlur = (field) => {
    let val = '';
    if (field === 'name') val = name;
    if (field === 'email') val = email;
    if (field === 'password') val = password;
    if (field === 'confirmPassword') val = confirmPassword;

    const err = validateField(field, val);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const nameErr = validateField('name', name);
    const emailErr = validateField('email', email);
    const passwordErr = validateField('password', password);
    const confirmErr = validateField('confirmPassword', confirmPassword, password);

    const newErrors = {};
    if (nameErr) newErrors.name = nameErr;
    if (emailErr) newErrors.email = emailErr;
    if (passwordErr) newErrors.password = passwordErr;
    if (confirmErr) newErrors.confirmPassword = confirmErr;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      if (nameErr) {
        nameRef.current?.focus();
      } else if (emailErr) {
        emailRef.current?.focus();
      } else if (passwordErr) {
        passwordRef.current?.focus();
      } else if (confirmErr) {
        confirmPasswordRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const res = await register(name.trim(), email.trim(), password);
      const firstName = res?.user?.name ? res.user.name.trim().split(' ')[0] : 'there';
      toast.success(`Welcome to ShopSmart, ${firstName}!`);
      navigate('/', { replace: true });
    } catch (err) {
      const fieldErrs = getFieldErrors(err);
      if (Object.keys(fieldErrs).length > 0) {
        setErrors(fieldErrs);
      }

      if (err?.response?.status === 409) {
        const msg = getErrorMessage(err) || 'Email already registered';
        setServerError(msg);
        setErrors((prev) => ({
          ...prev,
          email: prev.email || 'Email is already registered',
        }));
      } else {
        setServerError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create an account"
      subtitle="Join ShopSmart for personalized shopping and instant order tracking."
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
            ref={nameRef}
            id="register-name"
            label="Full Name"
            type="text"
            required
            autoComplete="name"
            placeholder="John Doe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => handleBlur('name')}
            error={errors.name}
            leftIcon={<User className="w-4 h-4" />}
          />
        </div>

        <div>
          <Input
            ref={emailRef}
            id="register-email"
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
            id="register-password"
            label="Password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => handleBlur('password')}
            error={errors.password}
            leftIcon={<Lock className="w-4 h-4" />}
          />
        </div>

        <div>
          <Input
            ref={confirmPasswordRef}
            id="register-confirm-password"
            label="Confirm Password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Repeat your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            onBlur={() => handleBlur('confirmPassword')}
            error={errors.confirmPassword}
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
            Create account
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-indigo-600 hover:text-indigo-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
