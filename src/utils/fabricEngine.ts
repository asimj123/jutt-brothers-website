import type { CartItem, Coupon, Product, WebsiteSettings } from '../types/fabric.ts';

export function formatPkr(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return `Rs. ${rounded.toLocaleString('en-PK')}`;
}

export function calculateDiscountAmount(
  coupon: Coupon | null | undefined,
  subtotal: number
): number {
  if (!coupon || !coupon.isActive) return 0;
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) return 0;
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) return 0;
  if (coupon.usedCount >= coupon.usageLimit) return 0;

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = Math.round((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = Math.min(coupon.discountValue, subtotal);
  }
  return Math.max(0, discount);
}

export function calculateCartSummary(
  items: CartItem[],
  coupon: Coupon | null | undefined,
  settings?: { freeDeliveryThreshold?: number; flatDeliveryCharge?: number }
) {
  const subtotal = items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const totalQuantity = items.reduce((acc, item) => acc + item.quantity, 0);

  const threshold = settings?.freeDeliveryThreshold ?? 5000;
  const flatCharge = settings?.flatDeliveryCharge ?? 250;

  const isFreeDelivery = subtotal >= threshold;
  const deliveryCharges = items.length === 0 ? 0 : isFreeDelivery ? 0 : flatCharge;
  const amountNeededForFreeDelivery = Math.max(0, threshold - subtotal);

  const discountAmount = calculateDiscountAmount(coupon, subtotal);
  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharges);

  return {
    subtotal,
    totalQuantity,
    deliveryCharges,
    isFreeDelivery,
    amountNeededForFreeDelivery,
    threshold,
    discountAmount,
    totalAmount,
  };
}

export function getProductBadge(product: Partial<Product>): { label: string; type: 'gold' | 'navy' | 'emerald' } | null {
  if (product.discountPercent && product.discountPercent > 0) {
    return { label: `${product.discountPercent}% OFF`, type: 'gold' };
  }
  if (product.isNewArrival) {
    return { label: 'NEW ARRIVAL', type: 'navy' };
  }
  if (product.isBestseller) {
    return { label: 'BESTSELLER', type: 'emerald' };
  }
  if (product.isFeatured) {
    return { label: 'ROYAL COLLECTION', type: 'gold' };
  }
  return null;
}
