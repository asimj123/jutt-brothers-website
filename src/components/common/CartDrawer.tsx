import React, { useState } from 'react';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Truck,
  ArrowRight,
  Sparkles,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { formatPkr } from '../../utils/fabricEngine';
import { apiRequest } from '../../utils/api';

interface CartDrawerProps {
  onNavigate: (path: string) => void;
}

export function CartDrawer({ onNavigate }: CartDrawerProps) {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
    clearCart,
    appliedCoupon,
    setAppliedCoupon,
    summary,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  if (!isCartOpen) return null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponError('');
    setCouponLoading(true);

    try {
      const data = await apiRequest<{
        valid: boolean;
        code: string;
        discountType: 'percentage' | 'fixed';
        discountValue: number;
        discountAmount: number;
      }>('/api/storefront/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotal: summary.subtotal }),
      });

      setAppliedCoupon({
        id: 0,
        code: data.code,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderAmount: 0,
        maxDiscount: null,
        usageLimit: 9999,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
      });
      setCouponInput('');
    } catch (err: any) {
      setCouponError(err.message || 'Invalid coupon code');
    } finally {
      setCouponLoading(false);
    }
  };

  const freeDeliveryProgress = Math.min(
    100,
    Math.round((summary.subtotal / summary.threshold) * 100)
  );

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer */}
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="p-5 border-b border-[#EEE9DF] flex items-center justify-between bg-[#F8F5EF]/60">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#17263D]" />
              <h2 className="font-serif text-lg font-bold text-[#17263D]">
                Shopping Bag ({summary.totalQuantity})
              </h2>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-1.5 rounded-full hover:bg-white text-[#736B5E] hover:text-[#17263D] transition-colors"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Meter */}
          <div className="px-5 py-3 bg-[#17263D] text-white text-xs">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#B99A63]" />
                <span className="font-medium text-[#EEE9DF]">
                  {summary.isFreeDelivery
                    ? 'Complimentary Nationwide Delivery Unlocked!'
                    : `Add ${formatPkr(summary.amountNeededForFreeDelivery)} more for Free Delivery`}
                </span>
              </div>
              <span className="font-bold text-[#B99A63]">{freeDeliveryProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#B99A63] transition-all duration-500 rounded-full"
                style={{ width: `${freeDeliveryProgress}%` }}
              />
            </div>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {items.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-[#F8F5EF] flex items-center justify-center text-[#B99A63]">
                  <ShoppingBag className="w-8 h-8 stroke-[1.5]" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#17263D]">Your Bag is Empty</h3>
                  <p className="text-xs text-[#736B5E] mt-1 max-w-xs mx-auto">
                    Discover our collection of Royal Boski, Giza Cotton, and Winter Karandi.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    onNavigate('/shop');
                  }}
                  className="btn-gold text-xs py-2.5 px-6 shadow-sm"
                >
                  Explore Luxury Fabrics
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={`${item.productId}-${item.colorName}`}
                  className="flex gap-4 pb-4 border-b border-[#EEE9DF] items-center"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-20 h-24 object-cover rounded-md border border-[#EEE9DF] bg-[#F8F5EF] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif text-sm font-bold text-[#17263D] truncate">
                      {item.productName}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-[#736B5E] mt-0.5">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      <span>{item.colorName}</span>
                      <span>•</span>
                      <span>{item.suitLength}</span>
                    </div>

                    <div className="font-serif text-sm font-bold text-[#17263D] mt-1">
                      {formatPkr(item.unitPrice)}
                    </div>

                    {/* Quantity controls */}
                    <div className="flex items-center justify-between mt-2">
                      <div className="inline-flex items-center border border-[#EEE9DF] rounded-md bg-[#F8F5EF]/60">
                        <button
                          onClick={() => updateQuantity(item.productId, item.colorName, -1)}
                          className="p-1 hover:bg-white text-[#17263D] transition-colors"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-bold text-[#17263D]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.productId, item.colorName, 1)}
                          className="p-1 hover:bg-white text-[#17263D] transition-colors"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        onClick={() => removeItem(item.productId, item.colorName)}
                        className="text-[#A0988A] hover:text-red-700 transition-colors p-1"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer & Checkout Summary */}
          {items.length > 0 && (
            <div className="p-5 border-t border-[#EEE9DF] bg-[#F8F5EF]/60 space-y-4">
              {/* Coupon input */}
              {appliedCoupon ? (
                <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Coupon <strong>{appliedCoupon.code}</strong> applied ({formatPkr(summary.discountAmount)} saved)</span>
                  </div>
                  <button
                    onClick={() => setAppliedCoupon(null)}
                    className="text-xs text-emerald-700 underline hover:text-emerald-900"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="space-y-1">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Coupon Code (e.g. WELCOME10)"
                      className="flex-1 text-xs border border-[#EEE9DF] rounded-md px-3 py-2 bg-white focus:outline-none focus:border-[#B99A63]"
                    />
                    <button
                      type="submit"
                      disabled={couponLoading || !couponInput.trim()}
                      className="btn-navy text-xs py-2 px-3 font-semibold disabled:opacity-50"
                    >
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  </div>
                  {couponError && (
                    <div className="text-[11px] text-red-600 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>{couponError}</span>
                    </div>
                  )}
                </form>
              )}

              {/* Subtotal breakdown */}
              <div className="space-y-1.5 text-xs text-[#736B5E]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#17263D]">{formatPkr(summary.subtotal)}</span>
                </div>
                {summary.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatPkr(summary.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Nationwide Delivery</span>
                  <span className="font-semibold text-[#17263D]">
                    {summary.deliveryCharges === 0 ? (
                      <span className="text-emerald-700">COMPLIMENTARY</span>
                    ) : (
                      formatPkr(summary.deliveryCharges)
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#17263D] pt-2 border-t border-[#EEE9DF]">
                  <span>Grand Total</span>
                  <span className="font-serif text-base">{formatPkr(summary.totalAmount)}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    onNavigate('/checkout');
                  }}
                  className="w-full btn-gold text-xs py-3 flex items-center justify-center gap-2 shadow-md uppercase tracking-wider font-bold"
                >
                  <span>Proceed to Secure Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="w-full text-center text-xs text-[#736B5E] hover:text-[#17263D] py-1"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
