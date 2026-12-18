import React, { useCallback, useEffect, useState } from 'react';
import { ShoppingBag, Package, Image as ImageIcon, Settings, MessageSquare, LogOut, Menu, X, ExternalLink } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStorefront } from '../../contexts/StorefrontContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { apiRequest } from '../../utils/api';
import type { WebsiteSettings } from '../../types/fabric';
import { AdminUiProvider } from './adminUi';
import { OrdersPanel } from './OrdersPanel';
import { ProductsPanel } from './ProductsPanel';
import { BannersPanel } from './BannersPanel';
import { SettingsPanel } from './SettingsPanel';
import { ReviewsPanel } from './ReviewsPanel';

type Section = 'orders' | 'products' | 'banners' | 'settings' | 'reviews';

const SECTIONS: Array<{ id: Section; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'banners', label: 'Hero Banners', icon: ImageIcon },
  { id: 'settings', label: 'Store Settings', icon: Settings },
  { id: 'reviews', label: 'Customer Reviews', icon: MessageSquare },
];

const sectionFromUrl = (): Section => {
  const s = window.location.pathname.split('/')[2] as Section;
  return SECTIONS.some((x) => x.id === s) ? s : 'orders';
};

export function AdminLayout({ onNavigateHome }: { onNavigateHome: () => void }) {
  return (
    <AdminUiProvider>
      <AdminShell onNavigateHome={onNavigateHome} />
    </AdminUiProvider>
  );
}

function AdminShell({ onNavigateHome }: { onNavigateHome: () => void }) {
  const { user, logout } = useAuth();
  const { refreshBootstrap, settings: storeSettings } = useStorefront();
  const [section, setSection] = useState<Section>(sectionFromUrl);
  const [menuOpen, setMenuOpen] = useState(false);
  const [newOrders, setNewOrders] = useState(0);
  const [settings, setSettings] = useState<WebsiteSettings | null>(storeSettings);

  useEffect(() => {
    if (storeSettings) setSettings(storeSettings);
  }, [storeSettings]);

  useEffect(() => {
    const onPop = () => setSection(sectionFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  // The orders tab badge: count orders that arrive while you're on another section.
  useEffect(() => {
    if (section === 'orders') setNewOrders(0);
  }, [section]);

  const go = (s: Section) => {
    setSection(s);
    setMenuOpen(false);
    const path = `/admin/${s}`;
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    window.scrollTo({ top: 0 });
  };

  // Keep the public website in sync after any admin change.
  const storefrontChanged = useCallback(() => {
    refreshBootstrap().catch(() => {});
  }, [refreshBootstrap]);

  const signOut = async () => {
    await logout();
    onNavigateHome();
  };

  // Light background polling for the order badge while another section is open.
  useEffect(() => {
    if (section === 'orders') return;
    let known: number | null = null;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const data = await apiRequest<{ orders: Array<{ id: number }> }>('/api/admin/orders');
        const max = data.orders.reduce((m, o) => Math.max(m, o.id), 0);
        if (known !== null && max > known) setNewOrders((c) => c + data.orders.filter((o) => o.id > known!).length);
        known = Math.max(known ?? 0, max);
      } catch {
        /* ignore */
      }
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => window.clearInterval(id);
  }, [section]);

  const nav = (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Admin sections">
      {SECTIONS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => go(id)}
          aria-current={section === id ? 'page' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            section === id ? 'bg-[#B99A63] text-[#17263D]' : 'text-[#D8D1C4] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Icon className="w-[18px] h-[18px]" />
          <span className="flex-1 text-left">{label}</span>
          {id === 'orders' && newOrders > 0 && (
            <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">{newOrders}</span>
          )}
        </button>
      ))}
    </nav>
  );

  const footer = (
    <div className="px-3 py-4 border-t border-white/10 space-y-1">
      <div className="px-3 pb-2 text-[11px] text-[#A0988A] truncate" title={user?.email}>
        Signed in as {user?.email}
      </div>
      <button onClick={onNavigateHome} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-[#D8D1C4] hover:bg-white/10 hover:text-white">
        <ExternalLink className="w-[18px] h-[18px]" /> View website
      </button>
      <button onClick={signOut} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-[#D8D1C4] hover:bg-white/10 hover:text-white">
        <LogOut className="w-[18px] h-[18px]" /> Sign out
      </button>
    </div>
  );

  const current = SECTIONS.find((s) => s.id === section)!;

  return (
    <div className="min-h-screen bg-[#F6F3EE]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-[#17263D] flex-col z-30">
        <div className="px-5 py-5 border-b border-white/10">
          <BrandLogo theme="light" size="sm" />
          <div className="text-[10px] uppercase tracking-[0.25em] text-[#B99A63] mt-2 font-semibold">Admin Panel</div>
        </div>
        {nav}
        {footer}
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-[#17263D] text-white flex items-center gap-3 px-3">
        <button onClick={() => setMenuOpen(true)} className="p-2 -ml-1 rounded-md hover:bg-white/10 relative" aria-label="Open menu">
          <Menu className="w-6 h-6" />
          {newOrders > 0 && <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500" />}
        </button>
        <span className="font-serif text-lg font-bold truncate">{current.label}</span>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#17263D] flex flex-col animate-fadeIn">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <BrandLogo theme="light" size="sm" />
              <button onClick={() => setMenuOpen(false)} className="p-2 text-white rounded-md hover:bg-white/10" aria-label="Close menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8">
          {section === 'orders' && <OrdersPanel settings={settings} />}
          {section === 'products' && <ProductsPanel onChanged={storefrontChanged} />}
          {section === 'banners' && <BannersPanel onChanged={storefrontChanged} />}
          {section === 'settings' && (
            <SettingsPanel
              onChanged={(s) => {
                setSettings(s);
                storefrontChanged();
              }}
            />
          )}
          {section === 'reviews' && <ReviewsPanel onChanged={storefrontChanged} />}
        </div>
      </main>
    </div>
  );
}
