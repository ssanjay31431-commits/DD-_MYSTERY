import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import API from '../services/api';
import { useToast } from '../context/ToastContext';

export const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { addToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    try {
      await API.post('/auth/forgot-password', { email });
      setSent(true);
      addToast('Reset instructions sent to your email');
    } catch (err) {
      addToast(err.response?.data?.message || 'Error sending email', 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-[var(--shadow-md)] space-y-6">
        
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-semibold text-[#111111]">Reset Your Password</h1>
          <p className="text-xs text-neutral-500">Enter your registered email address and we'll send password reset instructions.</p>
        </div>

        {!sent ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 btn btn-primary font-semibold text-xs uppercase"
            >
              Send Reset Link
            </button>
          </form>
        ) : (
          <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h4 className="font-semibold text-[#111111] text-sm">Check Your Inbox</h4>
            <p className="text-xs text-neutral-600">We have dispatched password reset instructions to <strong>{email}</strong>.</p>
          </div>
        )}

        <div className="text-center pt-2">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#111111]">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>

      </div>
    </div>
  );
};
