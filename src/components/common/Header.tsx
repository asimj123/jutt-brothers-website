import React, { useEffect, useState } from 'react';
import { Search, ShoppingBag, Menu, X, Lock, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useStorefront } from '../../contexts/StorefrontContext';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'Shop', path: '/shop' },
  { label: 'Contact Us', path: '/contact' },
  { label: 'Track Order', path: '/track-order' },
];

export function Header({ currentPath, onNavigate }: HeaderProps) {
  const { settings, setIsSearchOpen } = useStorefront();
  const { itemCount, setIsCartOpen } = useCart();
  const { isAdmin } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock page scroll while the mobile menu is open.
  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const go = (path: string) => {
    setIsMobileMenuOpen(false);
    onNavigate(path);
  };

  const adminLabel = isAdmin ? 'Admin Panel' : 'Admin Login';

  return (
    <header className="sticky top-0 z-40 w-full">
      <div
        className={`bg-white border-b border-[#EEE9DF]/80 transition-all duration-300 ${
          isScrolled ? 'py-2.5 shadow-sm' : 'py-3 md:py-4'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* Mobile: menu toggle */}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="lg:hidden p-2 -ml-1 text-[#17263D] hover:bg-[#F8F5EF] rounded-md transition-colors"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Logo + brand name */}
          <button
            onClick={() => go('/')}
            className="flex items-center text-left focus:outline-none shrink-0 min-w-0"
            aria-label="JUTT BROTHERS Home"
          >
            <BrandLogo size="md" />
          </button>

          {/* Desktop navigation */}
          <nav className="hidden lg:flex items-center gap-8 xl:gap-10" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <button
                  key={link.path}
                  onClick={() => go(link.path)}
                  className={`text-sm tracking-wide transition-all relative py-1 ${
                    active
                      ? 'text-[#17263D] font-medium after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-[#B99A63]'
                      : 'text-[#3A3A3A] hover:text-[#17263D]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Right-side actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 text-[#17263D] hover:bg-[#F8F5EF] rounded-md transition-colors"
              title="Search"
              aria-label="Search products"
            >
              <Search className="w-5 h-5 stroke-[1.5]" />
            </button>

            <button
              onClick={() => setIsCartOpen(true)}
              className="p-2 text-[#17263D] hover:bg-[#F8F5EF] rounded-md transition-colors relative"
              title="Cart"
              aria-label={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.5]" />
              {itemCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#17263D] text-white text-[9px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </button>

            <button
              onClick={() => go('/admin')}
              className="hidden lg:inline-flex items-center gap-1.5 ml-2 pl-4 border-l border-[#EEE9DF] text-xs uppercase tracking-wider text-[#736B5E] hover:text-[#17263D] transition-colors"
              title="For store administrators only"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{adminLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50 animate-fadeIn" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[85%] max-w-sm bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#EEE9DF]">
              <BrandLogo size="sm" />
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {[{ label: 'Home', path: '/' }, ...NAV_LINKS].map((link) => (
                <button
                  key={link.path}
                  onClick={() => go(link.path)}
                  className={`w-full text-left py-3 px-3 text-base font-serif font-bold rounded-md transition-colors ${
                    currentPath === link.path ? 'bg-[#F8F5EF] text-[#17263D]' : 'text-[#17263D] hover:bg-[#F8F5EF]'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsSearchOpen(true);
                }}
                className="w-full text-left py-3 px-3 text-base font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md flex items-center gap-2"
              >
                <Search className="w-4 h-4" /> Search
              </button>
            </nav>

            <div className="p-4 border-t border-[#EEE9DF] space-y-3">
              {settings?.phone && (
                <a
                  href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}
                  className="flex items-center justify-center gap-2 text-xs text-[#736B5E]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>
                    Customer Support: <span className="text-[#17263D] font-semibold">{settings.phone}</span>
                  </span>
                </a>
              )}
              <button
                onClick={() => go('/admin')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs uppercase tracking-wider text-[#736B5E] border border-[#EEE9DF] rounded-md hover:text-[#17263D]"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{adminLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
