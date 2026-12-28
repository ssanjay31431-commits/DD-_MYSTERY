import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { User, Mail, Phone, Lock, Gift, ArrowRight } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { safeRedirectPath } from '../utils/safeRedirect';

export const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const { register, googleLogin } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = safeRedirectPath(searchParams.get('redirect') || '/');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match');
      addToast('Passwords do not match', 'error');
      return;
    }
    setLoading(true);
    try {
      await register({ name, email, phone, password });
      navigate(redirect);
    } catch (err) {
      setAuthError(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse?.credential) return;
    setAuthError('');
    try {
      await googleLogin(credentialResponse.credential);
      navigate(redirect);
    } catch (err) {
      setAuthError(err?.message || 'Google sign-in could not be verified. Please try again.');
    }
  };

  const handleGoogleError = () => {
    setAuthError('Google Sign-In failed. Please try again or register with email.');
    addToast('Google Sign-In failed. Please try again.', 'error');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white p-8 sm:p-10 rounded-3xl border border-neutral-200 shadow-[var(--shadow-md)] text-center space-y-6">
        
        {/* Header */}
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#111111] flex items-center justify-center text-white mx-auto shadow-sm">
            <Gift className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#6D7AB2] block">
            DDMarket
          </span>
          <h1 className="text-2xl font-semibold text-[#111111]">
            Create Account
          </h1>
          <p className="text-xs text-neutral-500">
            Join DDMarket to start customizing your surprise boxes.
          </p>
        </div>

        {authError && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium text-left" role="alert">
            {authError}
          </div>
        )}

        {/* Continue with Google */}
        <div className="flex justify-center w-full">
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={handleGoogleError}
            use_fedcm_for_prompt={false}
            theme="outline"
            shape="pill"
            text="signup_with"
            size="large"
            width="100%"
          />
        </div>

        {/* Divider */}
        <div className="relative my-2">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-neutral-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-3 bg-white text-neutral-400 font-semibold uppercase tracking-wider text-[10px]">
              OR REGISTER WITH EMAIL
            </span>
          </div>
        </div>

        {/* Email & Password Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name *</label>
            <div className="relative">
              <User className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                placeholder="Rahul Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input pl-9 pr-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Email Address *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                placeholder="rahul@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input pl-9 pr-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Mobile Number</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type="tel"
                placeholder="+91 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input pl-9 pr-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                title="At least 8 characters"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input pl-9 pr-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Confirm Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input pl-9 pr-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 btn btn-primary font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
          >
            {loading ? 'Creating Account...' : 'CREATE ACCOUNT'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 text-xs text-neutral-500">
          Already have an account?{' '}
          <Link to={`/login?redirect=${encodeURIComponent(redirect)}`} className="font-semibold text-[#111111] hover:underline">
            Login
          </Link>
        </div>

      </div>
    </div>
  );
};
