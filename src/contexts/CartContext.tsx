import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CartItem, Coupon, Product } from '../types/fabric';
import { calculateCartSummary } from '../utils/fabricEngine';
import { useStorefront } from './StorefrontContext';

interface CartContextValue {
  items: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, colorName?: string, colorHex?: string, quantity?: number) => void;
  updateQuantity: (productId: number, colorName: string, delta: number) => void;
  removeItem: (productId: number, colorName: string) => void;
  clearCart: () => void;
  appliedCoupon: Coupon | null;
  setAppliedCoupon: (coupon: Coupon | null) => void;
  summary: ReturnType<typeof calculateCartSummary>;
  itemCount: number;
}

const CartContext = createContext<CartContextValue | null>(null);
const CART_STORAGE_KEY = 'jb_luxury_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useStorefront();

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addToCart = (
    product: Product,
    colorName?: string,
    colorHex?: string,
    quantity = 1
  ) => {
    const selectedColorName = colorName || product.colors?.[0]?.colorName || 'Classic Natural';
    const selectedColorHex = colorHex || product.colors?.[0]?.colorHex || '#17263D';

    // Primary image
    const primaryImg = product.images?.find((img) => img.isPrimary) || product.images?.[0];
    const imageUrl = primaryImg?.imageUrl || '/assets/fabrics/jb_fabric_cotton.jpg';

    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.productId === product.id && i.colorName === selectedColorName
      );

      if (existingIdx >= 0) {
        const next = [...prev];
        const updatedQty = next[existingIdx].quantity + quantity;
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: Math.min(product.stockQuantity || 20, updatedQty),
        };
        return next;
      }

      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          fabricType: product.fabricType,
          colorName: selectedColorName,
          colorHex: selectedColorHex,
          unitPrice: product.price,
          quantity,
          suitLength: product.suitLength || '4.5 Meters Unstitched',
          imageUrl,
        },
      ];
    });

    setIsCartOpen(true);
  };

  const updateQuantity = (productId: number, colorName: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => {
          if (i.productId === productId && i.colorName === colorName) {
            const nextQty = i.quantity + delta;
            return nextQty > 0 ? { ...i, quantity: nextQty } : null;
          }
          return i;
        })
        .filter((i): i is CartItem => i !== null)
    );
  };

  const removeItem = (productId: number, colorName: string) => {
    setItems((prev) => prev.filter((i) => !(i.productId === productId && i.colorName === colorName)));
  };

  const clearCart = () => {
    setItems([]);
    setAppliedCoupon(null);
  };

  const summary = useMemo(() => {
    return calculateCartSummary(items, appliedCoupon, {
      freeDeliveryThreshold: settings?.freeDeliveryThreshold ?? 5000,
      flatDeliveryCharge: settings?.flatDeliveryCharge ?? 250,
    });
  }, [items, appliedCoupon, settings]);

  const itemCount = useMemo(() => {
    return items.reduce((sum, item) => sum + item.quantity, 0);
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        appliedCoupon,
        setAppliedCoupon,
        summary,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
