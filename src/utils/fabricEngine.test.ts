import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPkr,
  calculateDiscountAmount,
  calculateCartSummary,
  getProductBadge,
} from './fabricEngine.ts';
import type { CartItem, Coupon } from '../types/fabric.ts';

test('formatPkr formats Pakistani Rupees with commas and Rs. prefix', () => {
  assert.equal(formatPkr(6850), 'Rs. 6,850');
  assert.equal(formatPkr(15000), 'Rs. 15,000');
  assert.equal(formatPkr(0), 'Rs. 0');
});

test('calculateDiscountAmount handles percentage discount and max discount cap', () => {
  const percentageCoupon: Coupon = {
    id: 1,
    code: 'EID10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 3000,
    maxDiscount: 1000,
    usageLimit: 100,
    usedCount: 0,
    expiresAt: null,
    isActive: true,
  };

  // 10% of 5,000 = 500
  assert.equal(calculateDiscountAmount(percentageCoupon, 5000), 500);

  // 10% of 20,000 = 2,000, capped at maxDiscount 1,000
  assert.equal(calculateDiscountAmount(percentageCoupon, 20000), 1000);

  // Subtotal below minOrderAmount 3000 returns 0
  assert.equal(calculateDiscountAmount(percentageCoupon, 2500), 0);
});

test('calculateDiscountAmount handles fixed discount', () => {
  const fixedCoupon: Coupon = {
    id: 2,
    code: 'JB500',
    discountType: 'fixed',
    discountValue: 500,
    minOrderAmount: 2000,
    maxDiscount: null,
    usageLimit: 100,
    usedCount: 0,
    expiresAt: null,
    isActive: true,
  };

  assert.equal(calculateDiscountAmount(fixedCoupon, 4000), 500);
});

test('calculateCartSummary computes free delivery threshold correctly', () => {
  const items: CartItem[] = [
    {
      productId: 1,
      productName: 'Egyptian Royal Giza Cotton',
      productSku: 'JB-GIZA-01',
      fabricType: 'Premium Cotton',
      colorName: 'Pure Ivory',
      colorHex: '#F8F5EF',
      unitPrice: 3200,
      quantity: 1,
      suitLength: '4.5 Meters Unstitched',
      imageUrl: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10',
    },
  ];

  // Subtotal = 3,200. Threshold = 5,000. Not free delivery. Flat charge = 250.
  const summary1 = calculateCartSummary(items, null, { freeDeliveryThreshold: 5000, flatDeliveryCharge: 250 });
  assert.equal(summary1.subtotal, 3200);
  assert.equal(summary1.isFreeDelivery, false);
  assert.equal(summary1.deliveryCharges, 250);
  assert.equal(summary1.amountNeededForFreeDelivery, 1800);
  assert.equal(summary1.totalAmount, 3450);

  // 2 suits = 6,400. Above 5,000 threshold. Free delivery!
  const items2: CartItem[] = [
    { ...items[0], quantity: 2 },
  ];
  const summary2 = calculateCartSummary(items2, null, { freeDeliveryThreshold: 5000, flatDeliveryCharge: 250 });
  assert.equal(summary2.subtotal, 6400);
  assert.equal(summary2.isFreeDelivery, true);
  assert.equal(summary2.deliveryCharges, 0);
  assert.equal(summary2.amountNeededForFreeDelivery, 0);
  assert.equal(summary2.totalAmount, 6400);
});

test('getProductBadge returns correct badge priority', () => {
  assert.deepEqual(getProductBadge({ discountPercent: 15 }), { label: '15% OFF', type: 'gold' });
  assert.deepEqual(getProductBadge({ isNewArrival: true }), { label: 'NEW ARRIVAL', type: 'navy' });
  assert.deepEqual(getProductBadge({ isBestseller: true }), { label: 'BESTSELLER', type: 'emerald' });
  assert.deepEqual(getProductBadge({ isFeatured: true }), { label: 'ROYAL COLLECTION', type: 'gold' });
  assert.equal(getProductBadge({}), null);
});
