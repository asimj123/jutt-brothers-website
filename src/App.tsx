import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { StorefrontProvider } from './contexts/StorefrontContext';
import { CartProvider } from './contexts/CartContext';
import { WishlistProvider } from './contexts/WishlistContext';

// Common Components
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { CartDrawer } from './components/common/CartDrawer';
import { QuickViewModal } from './components/common/QuickViewModal';
import { SearchModal } from './components/common/SearchModal';
import { AuthModal } from './pages/customer/AuthModal';

// Customer Pages
import { HomePage } from './pages/customer/HomePage';
import { ShopPage } from './pages/customer/ShopPage';
import { ProductDetailPage } from './pages/customer/ProductDetailPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { OrderConfirmationPage } from './pages/customer/OrderConfirmationPage';
import { OrderTrackingPage } from './pages/customer/OrderTrackingPage';
import { AccountPage } from './pages/customer/AccountPage';
import { AboutPage, ContactPage, PolicyPage } from './pages/customer/StaticPages';

// Admin Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminLayout } from './pages/admin/AdminLayout';

function JuttBrothersApp() {
  const { user, isAdmin } = useAuth();

  // Internal client navigation state
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname || '/';
  });

  const [routeParam, setRouteParam] = useState<string>(() => {
    const path = window.location.pathname;
    if (path.startsWith('/product/')) {
      return path.replace('/product/', '');
    }
    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('orderNumber') || '';
  });

  const [categoryFilter, setCategoryFilter] = useState<string>(() => {
    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('category') || 'all';
  });

  const [collectionFilter, setCollectionFilter] = useState<string>(() => {
    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('collection') || 'all';
  });

  // Synchronize browser history and navigation
  const navigate = (path: string) => {
    // Parse query params or paths
    const [pathname, search] = path.split('?');
    const searchParams = new URLSearchParams(search || '');

    if (searchParams.get('category')) {
      setCategoryFilter(searchParams.get('category') || 'all');
    } else {
      setCategoryFilter('all');
    }

    if (searchParams.get('collection')) {
      setCollectionFilter(searchParams.get('collection') || 'all');
    } else {
      setCollectionFilter('all');
    }

    if (pathname.startsWith('/product/')) {
      setRouteParam(pathname.replace('/product/', ''));
    } else if (pathname === '/order-confirmation' && searchParams.get('orderNumber')) {
      setRouteParam(searchParams.get('orderNumber') || '');
    } else if (pathname === '/track-order' && searchParams.get('orderNumber')) {
      setRouteParam(searchParams.get('orderNumber') || '');
    }

    setCurrentPath(pathname);
    window.history.pushState({}, '', path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('category')) setCategoryFilter(searchParams.get('category') || 'all');
      if (searchParams.get('collection')) setCollectionFilter(searchParams.get('collection') || 'all');
      if (path.startsWith('/product/')) setRouteParam(path.replace('/product/', ''));
      if (path === '/order-confirmation') setRouteParam(searchParams.get('orderNumber') || '');
      if (path === '/track-order') setRouteParam(searchParams.get('orderNumber') || '');
      setCurrentPath(path);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Admin route check
  if (currentPath === '/admin' || currentPath.startsWith('/admin/')) {
    if (isAdmin) {
      return <AdminLayout onNavigateHome={() => navigate('/')} />;
    }
    return (
      <AdminLoginPage
        onSuccess={() => navigate('/admin')}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5EF] text-[#252525] selection:bg-[#B99A63]/30 selection:text-[#17263D]">
      {/* Global Header */}
      <Header currentPath={currentPath} onNavigate={navigate} />

      {/* Main Page Routing */}
      <main className="flex-1">
        {currentPath === '/' && <HomePage onNavigate={navigate} />}

        {currentPath === '/shop' && (
          <ShopPage
            onNavigate={navigate}
            initialCategory={categoryFilter}
            initialCollection={collectionFilter}
          />
        )}

        {currentPath.startsWith('/product/') && (
          <ProductDetailPage productIdOrSlug={routeParam} onNavigate={navigate} />
        )}

        {currentPath === '/checkout' && <CheckoutPage onNavigate={navigate} />}

        {currentPath === '/order-confirmation' && (
          <OrderConfirmationPage orderNumber={routeParam} onNavigate={navigate} />
        )}

        {currentPath === '/track-order' && (
          <OrderTrackingPage initialOrderNumber={routeParam} onNavigate={navigate} />
        )}

        {currentPath === '/account' && <AccountPage onNavigate={navigate} />}

        {currentPath === '/wishlist' && (
          <ShopPage onNavigate={navigate} initialCategory="all" />
        )}

        {currentPath === '/about' && <AboutPage onNavigate={navigate} />}

        {currentPath === '/contact' && <ContactPage onNavigate={navigate} />}

        {currentPath === '/shipping-policy' && (
          <PolicyPage
            title="Nationwide Shipping & Delivery Policy"
            subtitle="Secure, Tracked, and Express Fabric Dispatch"
            content={[
              'JUTT BROTHERS delivers across all cities and remote regions in Pakistan via TCS and Leopards Courier.',
              'Complimentary Delivery: All orders of Rs. 5,000 or above qualify for 100% free nationwide express shipping.',
              'Standard Delivery Fee: Orders under Rs. 5,000 incur a nominal flat shipping fee of Rs. 250.',
              'Delivery Timelines: Parcels are packed in luxury presentation boxes and dispatched within 24 hours. Transit takes 2 to 3 business days.',
              'Tracking: Once dispatched, a tracking number and courier tracking link are sent via SMS and Email.',
            ]}
          />
        )}

        {currentPath === '/return-policy' && (
          <PolicyPage
            title="7-Day Hassle-Free Exchange Policy"
            subtitle="Your Absolute Satisfaction is Our Craftsmanship Guarantee"
            content={[
              'We take immense pride in the purity, hand-feel, and fall of our natural fabrics.',
              '7-Day Exchange Window: If for any reason the texture, shade, or weave does not fully meet your expectations, you may return the uncut suit length within 7 days of delivery.',
              'Conditions: The fabric must remain uncut, unwashed, and in its original presentation packaging with attached brand tags.',
              'Process: Contact our Concierge via WhatsApp (+92 300 8472911) with your Order Reference Number to initiate an immediate exchange or store credit.',
            ]}
          />
        )}

        {currentPath === '/privacy-policy' && (
          <PolicyPage
            title="Privacy & Data Protection Policy"
            subtitle="Protecting Your Personal Information"
            content={[
              'At JUTT BROTHERS, we hold our patrons’ privacy in highest regard.',
              'Information Collection: We collect only the necessary information (Name, Delivery Address, Phone Number, Email) needed to fulfill your order and provide dispatch updates.',
              'Payment Security: Credit card and banking transactions are processed via secure industry-standard encryption. We never store raw debit or credit card details.',
              'No Third-Party Sharing: Your contact information is never sold, leased, or shared with unauthorized commercial entities.',
            ]}
          />
        )}

        {currentPath === '/terms-conditions' && (
          <PolicyPage
            title="Terms of Service & Fabric Specifications"
            subtitle="Standard Luxury Textile Purchasing Conditions"
            content={[
              'Standard Suit Length: Every unstitched suit is guaranteed to measure at least 4.5 meters with a standard Bara Arz width of 54 to 56 inches.',
              'Color Accuracy: We calibrate product photography to represent true fabric shades under natural lighting. Minor variations may occur across different device screens.',
              'Pre-Shrinking Advice: Pure natural cottons and khaddar should be soaked in clean cold water for 1 to 2 hours prior to bespoke tailoring.',
            ]}
          />
        )}
      </main>

      {/* Global Footer */}
      <Footer onNavigate={navigate} />

      {/* Global Modals & Drawers */}
      <CartDrawer onNavigate={navigate} />
      <QuickViewModal onNavigate={navigate} />
      <SearchModal onNavigate={navigate} />
      <AuthModal onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StorefrontProvider>
        <CartProvider>
          <WishlistProvider>
            <JuttBrothersApp />
          </WishlistProvider>
        </CartProvider>
      </StorefrontProvider>
    </AuthProvider>
  );
}
