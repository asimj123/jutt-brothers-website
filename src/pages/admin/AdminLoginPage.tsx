import React, { useState } from 'react';
import { Lock, Mail, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandLogo } from '../../components/common/BrandLogo';

interface AdminLoginPageProps {
  onSuccess: () => void;
  onNavigateHome: () => void;
}

export function AdminLoginPage({ onSuccess, onNavigateHome }: AdminLoginPageProps) {
  const { adminLogin } = useAuth();
  const [email, setEmail] = useState('asimj1234567@gmail.com');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await adminLogin(email.trim(), password);
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Invalid admin credentials. Please verify your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#17263D] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-6 text-left">
        <div className="text-center space-y-2">
          <BrandLogo variant="stacked" size="lg" />
          <div className="pt-2">
            <span className="text-[10px] uppercase font-bold tracking-[0.25em] text-[#B99A63] bg-[#F8F5EF] px-3 py-1 rounded-full border border-[#EEE9DF]">
              Admin Control Center
            </span>
          </div>
          <p className="text-xs text-[#736B5E]">
            Direct owner access. No OTP required.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-[#17263D] block mb-1">Admin Email</label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="asimj1234567@gmail.com"
                className="w-full p-2.5 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63] font-medium text-[#17263D]"
              />
              <Mail className="w-3.5 h-3.5 text-[#A0988A] absolute left-2.5 top-3" />
            </div>
          </div>

          <div>
            <label className="font-semibold text-[#17263D] block mb-1">Admin Password</label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full p-2.5 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63] text-[#17263D]"
              />
              <Lock className="w-3.5 h-3.5 text-[#A0988A] absolute left-2.5 top-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-gold text-xs py-3 font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md"
          >
            <span>{loading ? 'Logging in...' : 'Sign In to Admin Panel'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-[#EEE9DF] text-center">
          <button
            onClick={onNavigateHome}
            className="text-xs text-[#736B5E] hover:text-[#17263D] hover:underline"
          >
            &larr; Return to Customer Storefront
          </button>
        </div>
      </div>
    </div>
  );
}
