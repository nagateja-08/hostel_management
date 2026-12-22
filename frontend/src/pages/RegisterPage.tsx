import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/client';
import { BrandMark } from '../components/layout/Sidebar';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [propertyName, setPropertyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        property_name: propertyName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
      });
      showToast('Account created', { description: 'Welcome to PG PayTrack.' });
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to create account'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8F9F6] px-4 py-10">
      <div className="mx-auto w-full max-w-[430px]">
        <div className="mb-6 flex items-center gap-2.5">
          <BrandMark />
          <div>
            <div className="text-[16px] font-semibold tracking-[-0.02em] text-[#202522] leading-none">
              PG PayTrack
            </div>
            <div className="mt-1 text-[12px] text-[#777F79] leading-none">
              Set up your PG property workspace
            </div>
          </div>
        </div>

        <div className="surface-3d rounded-xl p-6">
          <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-[#202522]">
            Create PG Admin account
          </h1>
          <p className="mt-1 text-[13px] text-[#777F79]">
            Set up your PG property workspace. Residents sign in separately under the Tenant tab.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {error && (
              <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">Owner Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rajesh Kulkarni"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                PG / Hostel Name
              </label>
              <input
                type="text"
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                placeholder="e.g. Sri Sai Residency PG"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">Email</label>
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
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Password (min 8 characters)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <Button type="submit" className="w-full" loading={loading}>
              Create Account
            </Button>
          </form>

          <p className="mt-4 text-center text-[12.5px] text-[#777F79]">
            Already registered?{' '}
            <Link to="/login" className="font-medium text-[#174C3C] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
