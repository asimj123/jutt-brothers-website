import React, { useState, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  ChevronDown,
  Phone,
  Truck,
  Sparkles,
  ShieldCheck,
  Compass,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { MegaMenu } from './MegaMenu';
import { useStorefront } from '../../contexts/StorefrontContext';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { useAuth } from '../../contexts/AuthContext';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Header({ currentPath, onNavigate }: HeaderProps) {
  const { settings, categories, collections, setIsSearchOpen } = useStorefront();
  const { itemCount, setIsCartOpen } = useCart();
  const { wishlistCount } = useWishlist();
  const { user, setAuthModalOpen, setAuthModalMode } = useAuth();

  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleAccountClick = () => {
    if (user) {
      if (user.role === 'admin' || user.role === 'owner') {
        onNavigate('/admin');
      } else {
        onNavigate('/account');
      }
    } else {
      setAuthModalMode('login');
      setAuthModalOpen(true);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full transition-all duration-300">
      {/* Main Header Bar (Matching Reference Layout) */}
      <div
        className={`bg-white border-b border-[#EEE9DF]/80 transition-all duration-300 ${
          isScrolled ? 'py-3 shadow-sm' : 'py-4 md:py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Mobile Menu & Search Button */}
          <div className="flex items-center gap-1 lg:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-[#17263D] hover:bg-[#F8F5EF] rounded-md transition-colors"
              aria-label="Open mobile navigation"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 text-[#17263D] hover:bg-[#F8F5EF] rounded-md transition-colors"
              aria-label="Search fabrics"
            >
              <Search className="w-5 h-5 stroke-[1.5]" />
            </button>
          </div>

          {/* Left: Brand Logo & Monogram */}
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center text-left focus:outline-none shrink-0"
            aria-label="JUTT BROTHERS Home"
          >
            <BrandLogo size="md" />
          </button>

          {/* Center: Reference Navigation */}
          <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
            <button
              onClick={() => onNavigate('/')}
              className={`text-sm tracking-wide transition-all relative py-1 ${
                currentPath === '/'
                  ? 'text-[#17263D] font-medium after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-[#17263D]'
                  : 'text-[#3A3A3A] hover:text-[#17263D]'
              }`}
            >
              Home
            </button>

            <button
              onClick={() => onNavigate('/shop')}
              className={`text-sm tracking-wide transition-all relative py-1 ${
                currentPath === '/shop' && !window.location.search
                  ? 'text-[#17263D] font-medium after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-[#17263D]'
                  : 'text-[#3A3A3A] hover:text-[#17263D]'
              }`}
            >
              Shop All
            </button>

            {/* Collections with Dropdown Chevron */}
            <div
              className="relative py-1"
              onMouseEnter={() => setIsMegaMenuOpen(true)}
            >
              <button
                onClick={() => setIsMegaMenuOpen(!isMegaMenuOpen)}
                className={`text-sm tracking-wide inline-flex items-center gap-1.5 transition-all ${
                  isMegaMenuOpen || currentPath.includes('collection') || currentPath.includes('category')
                    ? 'text-[#17263D] font-medium'
                    : 'text-[#3A3A3A] hover:text-[#17263D]'
                }`}
              >
                <span>Collections</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isMegaMenuOpen ? 'rotate-180 text-[#17263D]' : 'text-[#736B5E]'}`} />
              </button>
            </div>

            <button
              onClick={() => onNavigate('/about')}
              className={`text-sm tracking-wide transition-all relative py-1 ${
                currentPath === '/about'
                  ? 'text-[#17263D] font-medium after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-[#17263D]'
                  : 'text-[#3A3A3A] hover:text-[#17263D]'
              }`}
            >
              About Us
            </button>

            <button
              onClick={() => onNavigate('/track-order')}
              className={`text-sm tracking-wide transition-all relative py-1 ${
                currentPath === '/track-order'
                  ? 'text-[#17263D] font-medium after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-[#17263D]'
                  : 'text-[#3A3A3A] hover:text-[#17263D]'
              }`}
            >
              Track Order
            </button>

            <button
              onClick={() => onNavigate('/contact')}
              className={`text-sm tracking-wide transition-all relative py-1 ${
                currentPath === '/contact'
                  ? 'text-[#17263D] font-medium after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-[#17263D]'
                  : 'text-[#3A3A3A] hover:text-[#17263D]'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Right: Search, Account, Wishlist, Shopping Bag */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => setIsSearchOpen(true)}
              className="hidden lg:flex p-1.5 text-[#17263D] hover:opacity-70 transition-opacity"
              title="Search Fabrics"
              aria-label="Search Fabrics"
            >
              <Search className="w-5 h-5 stroke-[1.5]" />
            </button>

            <button
              onClick={handleAccountClick}
              className="p-1.5 text-[#17263D] hover:opacity-70 transition-opacity relative"
              title={user ? `${user.name} (${user.role})` : 'Sign In'}
              aria-label="Customer Account"
            >
              <User className="w-5 h-5 stroke-[1.5]" />
              {user && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#17263D] ring-2 ring-white" />
              )}
            </button>

            <button
              onClick={() => onNavigate('/wishlist')}
              className="p-1.5 text-[#17263D] hover:opacity-70 transition-opacity relative"
              title="Wishlist"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5 stroke-[1.5]" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#17263D] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setIsCartOpen(true)}
              className="p-1.5 text-[#17263D] hover:opacity-70 transition-opacity relative"
              title="Shopping Bag"
              aria-label="Shopping Bag"
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.5]" />
              <span className="absolute -top-0.5 -right-0.5 bg-[#17263D] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {itemCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mega Menu Dropdown */}
      <MegaMenu
        categories={categories}
        collections={collections}
        isOpen={isMegaMenuOpen}
        onClose={() => setIsMegaMenuOpen(false)}
        onNavigate={onNavigate}
      />

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 top-[100px] z-50 bg-black/60 backdrop-blur-sm lg:hidden animate-fadeIn">
          <div className="bg-white w-4/5 max-w-sm h-full p-6 overflow-y-auto shadow-2xl flex flex-col justify-between">
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#EEE9DF]">
                <BrandLogo size="sm" />
              </div>

              {/* Navigation items */}
              <div className="space-y-2">
                <button
                  onClick={() => {
                    onNavigate('/');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Home
                </button>
                <button
                  onClick={() => {
                    onNavigate('/shop');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Shop All Fabrics
                </button>
                <button
                  onClick={() => {
                    onNavigate('/shop?category=boski');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Pure Boski Silk
                </button>
                <button
                  onClick={() => {
                    onNavigate('/shop?category=cotton');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Premium Egyptian Cotton
                </button>
                <button
                  onClick={() => {
                    onNavigate('/shop?category=wash-wear');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Wrinkle-Free Wash & Wear
                </button>
                <button
                  onClick={() => {
                    onNavigate('/shop?category=karandi');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Luxury Karandi
                </button>
                <button
                  onClick={() => {
                    onNavigate('/about');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Brand Story
                </button>
                <button
                  onClick={() => {
                    onNavigate('/track-order');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Track My Order
                </button>
                <button
                  onClick={() => {
                    onNavigate('/contact');
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2 px-3 text-sm font-serif font-bold text-[#17263D] hover:bg-[#F8F5EF] rounded-md"
                >
                  Contact Concierge
                </button>
              </div>
            </div>

            {/* Bottom Account & Support */}
            <div className="pt-6 border-t border-[#EEE9DF] space-y-3">
              <button
                onClick={() => {
                  handleAccountClick();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full btn-navy text-xs py-2.5 flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4" />
                <span>{user ? `Account (${user.name})` : 'Sign In / Register'}</span>
              </button>
              {settings?.phone && (
                <div className="text-center text-xs text-[#736B5E]">
                  Customer Support: <span className="text-[#17263D] font-semibold">{settings.phone}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
