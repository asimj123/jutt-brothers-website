import React, { useState } from 'react';
import { X, Lock, Mail, User, Phone, MapPin, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandLogo } from '../../components/common/BrandLogo';

interface AuthModalProps {
  onNavigate: (path: string) => void;
}

export function AuthModal({ onNavigate }: AuthModalProps) {
  const { isAuthModalOpen, setAuthModalOpen, authModalMode, setAuthModalMode, login, register } =
    useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (authModalMode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          city: city.trim(),
        });
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={() => setAuthModalOpen(false)}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Modal Card */}
      <div className="relative bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl z-10 animate-scaleUp text-left space-y-6">
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute top-4 right-4 p-2 text-[#736B5E] hover:text-[#17263D] rounded-full hover:bg-[#F8F5EF]"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <BrandLogo size="md" variant="stacked" />
          <p className="text-xs text-[#736B5E] pt-2">
            {authModalMode === 'login'
              ? 'Access your saved addresses and order tracking history.'
              : 'Create your gentleman profile for express nationwide checkout.'}
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-[#EEE9DF]">
          <button
            onClick={() => {
              setAuthModalMode('login');
              setError('');
            }}
            className={`flex-1 pb-2.5 text-xs font-bold uppercase tracking-wider text-center border-b-2 transition-all ${
              authModalMode === 'login'
                ? 'border-[#B99A63] text-[#17263D]'
                : 'border-transparent text-[#736B5E]'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => {
              setAuthModalMode('register');
              setError('');
            }}
            className={`flex-1 pb-2.5 text-xs font-bold uppercase tracking-wider text-center border-b-2 transition-all ${
              authModalMode === 'register'
                ? 'border-[#B99A63] text-[#17263D]'
                : 'border-transparent text-[#736B5E]'
            }`}
          >
            Register Account
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {authModalMode === 'register' && (
            <div>
              <label className="font-semibold text-[#17263D] block mb-1">Full Name</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Asim Jutt"
                  className="w-full p-2.5 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
                <User className="w-3.5 h-3.5 text-[#A0988A] absolute left-2.5 top-3" />
              </div>
            </div>
          )}

          <div>
            <label className="font-semibold text-[#17263D] block mb-1">Email Address</label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. asim@example.com"
                className="w-full p-2.5 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
              />
              <Mail className="w-3.5 h-3.5 text-[#A0988A] absolute left-2.5 top-3" />
            </div>
          </div>

          {authModalMode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Phone (Optional)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300 1234567"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Lahore / Karachi"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="font-semibold text-[#17263D] block mb-1">Password</label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full p-2.5 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
              />
              <Lock className="w-3.5 h-3.5 text-[#A0988A] absolute left-2.5 top-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-gold text-xs py-3 uppercase tracking-wider font-bold shadow-sm"
          >
            {loading ? 'Authenticating...' : authModalMode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="pt-2 border-t border-[#EEE9DF] text-center text-xs text-[#736B5E]">
          Store owner or manager?{' '}
          <button
            onClick={() => {
              setAuthModalOpen(false);
              onNavigate('/admin');
            }}
            className="text-[#B99A63] font-semibold hover:underline"
          >
            Go to Admin Login Portal &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
