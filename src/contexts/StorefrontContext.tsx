import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import type {
  Category,
  Collection,
  HomepageBanner,
  Product,
  Review,
  WebsiteSettings,
} from '../types/fabric';

interface StorefrontContextValue {
  categories: Category[];
  collections: Collection[];
  banners: HomepageBanner[];
  settings: WebsiteSettings | null;
  featuredProducts: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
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
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<any>('/api/storefront/bootstrap');
      setCategories(data.categories || []);
      setCollections(data.collections || []);
      setBanners(data.banners || []);
      setSettings(data.settings || null);
      setFeaturedProducts(data.featuredProducts || []);
      setNewArrivals(data.newArrivals || []);
      setBestSellers(data.bestSellers || []);
      setReviews(data.reviews || []);
    } catch (err) {
      console.error('Failed to load storefront bootstrap data:', err);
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
        categories,
        collections,
        banners,
        settings,
        featuredProducts,
        newArrivals,
        bestSellers,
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
