import React, { useState } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useStorefront } from '../../contexts/StorefrontContext';
import { apiRequest } from '../../utils/api';
import { formatPkr } from '../../utils/fabricEngine';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { settings, setIsSearchOpen } = useStorefront();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) return;
    setLoading(true);
    try {
      await apiRequest('/api/storefront/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSubscribed(true);
      setEmail('');
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="bg-[#17263D] text-[#EEE9DF] border-t border-[#B99A63]/30 pt-12 sm:pt-16 pb-10">
      {/* 1. Value Proposition Pillars */}
      <div className="max-w-7xl mx-auto px-6 mb-12 sm:mb-16 pb-10 sm:pb-12 border-b border-white/10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
          <div className="flex items-center gap-4 justify-center md:justify-start">
            <div className="w-12 h-12 rounded-full bg-[#B99A63]/15 border border-[#B99A63]/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-[#B99A63]" />
            </div>
            <div>
              <h5 className="font-serif text-sm font-bold text-white tracking-wider">
                100% PURE NATURAL FIBERS
              </h5>
              <p className="text-xs text-[#C8BCA8] mt-0.5">
                Authentic silk boski, long-staple cotton & winter khaddar.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 justify-center md:justify-start">
            <div className="w-12 h-12 rounded-full bg-[#B99A63]/15 border border-[#B99A63]/40 flex items-center justify-center shrink-0">
              <Truck className="w-6 h-6 text-[#B99A63]" />
            </div>
            <div>
              <h5 className="font-serif text-sm font-bold text-white tracking-wider">
                FREE NATIONWIDE DELIVERY
              </h5>
              <p className="text-xs text-[#C8BCA8] mt-0.5">
                On all orders above {formatPkr(settings?.freeDeliveryThreshold ?? 5000)}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 justify-center md:justify-start">
            <div className="w-12 h-12 rounded-full bg-[#B99A63]/15 border border-[#B99A63]/40 flex items-center justify-center shrink-0">
              <RotateCcw className="w-6 h-6 text-[#B99A63]" />
            </div>
            <div>
              <h5 className="font-serif text-sm font-bold text-white tracking-wider">
                7-DAY HASSLE-FREE EXCHANGE
              </h5>
              <p className="text-xs text-[#C8BCA8] mt-0.5">
                Complete peace of mind on uncut unstitched fabrics.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 mb-12 sm:mb-16">
        {/* Brand identity & story */}
        <div className="lg:col-span-2 space-y-4">
          <BrandLogo variant="stacked" theme="light" size="lg" className="items-start text-left" />
          <p className="text-xs text-[#C8BCA8] leading-relaxed max-w-sm mt-3">
            JUTT BROTHERS represents the pinnacle of subcontinental luxury menswear fabrics. Each suit length is meticulously cut to a generous 4.5 meters (Bara Arz 54-56") ensuring flawless bespoke tailoring.
          </p>

          <div className="pt-2 text-xs space-y-2 text-[#C8BCA8]">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#B99A63] shrink-0 mt-0.5" />
              <span>{settings?.address}</span>
            </div>
            {settings?.phone && (
              <a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`} className="flex items-center gap-2.5 hover:text-white">
                <Phone className="w-4 h-4 text-[#B99A63] shrink-0" />
                <span>Phone: {settings.phone}</span>
              </a>
            )}
            {settings?.whatsapp && (
              <a
                href={`https://wa.me/${settings.whatsapp.replace(/[^\d]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-white"
              >
                <Phone className="w-4 h-4 text-[#B99A63] shrink-0" />
                <span>WhatsApp: {settings.whatsapp}</span>
              </a>
            )}
            {settings?.customerService && settings.customerService !== settings.phone && (
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#B99A63] shrink-0" />
                <span>Customer Service: {settings.customerService}</span>
              </div>
            )}
            {settings?.email && (
              <a href={`mailto:${settings.email}`} className="flex items-center gap-2.5 hover:text-white break-all">
                <Mail className="w-4 h-4 text-[#B99A63] shrink-0" />
                <span>{settings.email}</span>
              </a>
            )}
          </div>
        </div>

        {/* Shop */}
        <div>
          <h4 className="font-serif text-xs uppercase tracking-[0.2em] text-[#B99A63] font-bold mb-4">Shop</h4>
          <ul className="space-y-2.5 text-xs text-[#C8BCA8]">
            <li>
              <button onClick={() => onNavigate('/shop')} className="hover:text-white transition-colors">
                All Products
              </button>
            </li>
            <li>
              <button onClick={() => setIsSearchOpen(true)} className="hover:text-white transition-colors">
                Search Products
              </button>
            </li>
          </ul>
        </div>

        {/* Customer Care */}
        <div>
          <h4 className="font-serif text-xs uppercase tracking-[0.2em] text-[#B99A63] font-bold mb-4">
            Customer Care
          </h4>
          <ul className="space-y-2 text-xs text-[#C8BCA8]">
            <li>
              <button onClick={() => onNavigate('/track-order')} className="hover:text-white transition-colors">
                Track Your Order
              </button>
            </li>
            <li>
              <button onClick={() => onNavigate('/about')} className="hover:text-white transition-colors">
                The Art of Fine Fabric
              </button>
            </li>
            <li>
              <button onClick={() => onNavigate('/contact')} className="hover:text-white transition-colors">
                Contact Concierge
              </button>
            </li>
            <li>
              <button onClick={() => onNavigate('/shipping-policy')} className="hover:text-white transition-colors">
                Shipping & Delivery Policy
              </button>
            </li>
            <li>
              <button onClick={() => onNavigate('/return-policy')} className="hover:text-white transition-colors">
                7-Day Exchange Policy
              </button>
            </li>
          </ul>
        </div>

        {/* Newsletter & Club */}
        <div>
          <h4 className="font-serif text-xs uppercase tracking-[0.2em] text-[#B99A63] font-bold mb-3">
            JB Gentlemen's Club
          </h4>
          <p className="text-xs text-[#C8BCA8] mb-4">
            Receive private notifications for limited-edition Eid drops, rare Silk Boski weaves, and private trunk sales.
          </p>

          {subscribed ? (
            <div className="bg-[#B99A63]/20 border border-[#B99A63]/40 rounded-lg p-3 text-xs text-[#EEE9DF] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#B99A63]" />
              <span>Welcome to the JUTT BROTHERS Circle.</span>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="space-y-2">
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  required
                  className="w-full bg-white/5 border border-white/20 rounded-md px-3 py-2 text-xs text-white placeholder-[#8F8778] focus:outline-none focus:border-[#B99A63]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full btn-gold text-xs py-2 flex items-center justify-center gap-1.5"
              >
                <span>{loading ? 'Subscribing...' : 'Join Exclusive Club'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-[#A0988A] block mb-2">
              Accepted Payment Methods
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#C8BCA8]">
              <span className="px-2 py-1 bg-white/10 rounded">Cash on Delivery</span>
              <span className="px-2 py-1 bg-white/10 rounded">Bank Transfer</span>
              {settings?.bankDetails?.bankName && (
                <span className="px-2 py-1 bg-white/10 rounded">{settings.bankDetails.bankName}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bottom Legal & Copyright Bar */}
      <div className="max-w-7xl mx-auto px-6 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8F8778]">
        <div className="text-center sm:text-left">
          &copy; {new Date().getFullYear()} {settings?.siteName || 'JUTT BROTHERS'}. All Rights Reserved.
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <button onClick={() => onNavigate('/privacy-policy')} className="hover:text-white transition-colors">
            Privacy Policy
          </button>
          <button onClick={() => onNavigate('/terms-conditions')} className="hover:text-white transition-colors">
            Terms of Service
          </button>
          <button onClick={() => onNavigate('/admin')} className="hover:text-[#B99A63] transition-colors">
            Admin Access
          </button>
        </div>
      </div>
    </footer>
  );
}
