import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { BrandMark } from '../components/layout/Sidebar';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      showToast('Signed in to PG PayTrack');
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail('rajesh@srisairesidency.in');
    setPassword('PayTrack@2026');
    setError('');
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8F9F6] px-4 py-10">
      <div className="mx-auto w-full max-w-[400px]">
        <div className="mb-6 flex items-center gap-2.5">
          <BrandMark />
          <div>
            <div className="text-[16px] font-semibold tracking-[-0.02em] text-[#202522] leading-none">
              PG PayTrack
            </div>
            <div className="mt-1 text-[12px] text-[#777F79] leading-none">
              Rent & resident ledger for PG owners
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white p-6">
          <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-[#202522]">
            Sign in to your account
          </h1>
          <p className="mt-1 text-[13px] text-[#777F79]">
            Manage rooms, residents, UPI receipts, and monthly rent.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@property.in"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-9 w-full rounded-md border border-[#DCE0DA] bg-white pl-3 pr-9 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-2.5 top-2.5 text-[#777F79] hover:text-[#202522]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" loading={loading}>
              Sign In
            </Button>
          </form>

          <div className="mt-5 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12px] font-medium text-[#202522]">
                  Demo Property (Sri Sai Residency PG)
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#777F79]">
                  rajesh@srisairesidency.in · PayTrack@2026
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={fillDemo}>
                Fill
              </Button>
            </div>
          </div>

          <p className="mt-4 text-center text-[12.5px] text-[#777F79]">
            New PG property?{' '}
            <Link to="/register" className="font-medium text-[#174C3C] hover:underline">
              Create owner account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
