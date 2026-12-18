import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import type { HomepageBanner, Product, Review, WebsiteSettings } from '../types/fabric';

interface StorefrontContextValue {
  banners: HomepageBanner[];
  settings: WebsiteSettings | null;
  /** The (up to 10) products shown on the homepage, in the admin's display order. */
  homeProducts: Product[];
  totalProducts: number;
  /** Reviews the admin marked "Show on homepage". */
  reviews: Review[];
  loading: boolean;
  refreshBootstrap: () => Promise<void>;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function StorefrontProvider({ children }: { children: React.ReactNode }) {
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [homeProducts, setHomeProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<any>('/api/storefront/bootstrap');
      setBanners(data.banners || []);
      setSettings(data.settings || null);
      setHomeProducts(data.homeProducts || []);
      setTotalProducts(Number(data.totalProducts || 0));
      setReviews(data.reviews || []);
    } catch (err) {
      console.error('Failed to load storefront data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  return (
    <StorefrontContext.Provider
      value={{
        banners,
        settings,
        homeProducts,
        totalProducts,
        reviews,
        loading,
        refreshBootstrap,
        isSearchOpen,
        setIsSearchOpen,
        quickViewProduct,
        setQuickViewProduct,
      }}
    >
      {children}
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) throw new Error('useStorefront must be used inside StorefrontProvider');
  return ctx;
}
