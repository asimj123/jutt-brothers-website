import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Printer,
  Compass,
  ArrowRight,
  Package,
  Banknote,
  MapPin,
  Calendar,
} from 'lucide-react';
import { apiRequest } from '../../utils/api';
import type { Order } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';

interface OrderConfirmationPageProps {
  orderNumber: string;
  onNavigate: (path: string) => void;
}

export function OrderConfirmationPage({ orderNumber, onNavigate }: OrderConfirmationPageProps) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderNumber) return;
    const fetchOrder = async () => {
      setLoading(true);
      try {
        const data = await apiRequest<{ order: Order }>(
          `/api/storefront/orders/track/${encodeURIComponent(orderNumber)}`
        );
        setOrder(data.order);
      } catch (err) {
        console.error('Failed to load order confirmation:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <div className="w-10 h-10 mx-auto border-2 border-[#B99A63] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[#736B5E]">Loading your order...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-[#17263D]">Order Not Found</h2>
        <p className="text-xs text-[#736B5E]">Unable to locate order #{orderNumber}.</p>
        <button onClick={() => onNavigate('/')} className="btn-navy text-xs py-2.5 px-6">
          Return to Storefront
        </button>
      </div>
    );
  }

  const itemCount = order.items.reduce((n, it) => n + it.quantity, 0);
  const paymentLabel =
    order.paymentMethod === 'cod'
      ? 'Cash on Delivery (COD)'
      : order.paymentMethod === 'card'
      ? 'Online Card Payment'
      : 'Direct Bank Transfer';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-5 sm:space-y-6">
      {/* Confirmation */}
      <div className="bg-white rounded-2xl border border-[#EEE9DF] px-5 py-8 sm:px-10 sm:py-10 shadow-sm text-center">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-50 text-emerald-700 mx-auto flex items-center justify-center border border-emerald-200">
          <CheckCircle2 className="w-8 h-8 sm:w-9 sm:h-9" />
        </div>

        <span className="mt-5 text-[11px] sm:text-xs uppercase font-semibold tracking-[0.22em] text-[#B99A63] block">
          Order Confirmed &amp; Received
        </span>

        <h1 className="mt-3 font-serif text-[1.75rem] leading-tight sm:text-4xl font-bold text-[#17263D] break-words">
          Thank You, {order.customerName}!
        </h1>

        <p className="mt-4 text-[13px] sm:text-sm text-[#736B5E] max-w-md mx-auto leading-relaxed">
          Your order has been placed successfully. Thank you for choosing JUTT BROTHERS. We appreciate your trust in us.
          Your order details have been received, and we’ll keep you updated on its progress.
        </p>

        <div className="mt-6 mx-auto max-w-xs rounded-xl border border-[#B99A63]/40 bg-[#F8F5EF] px-5 py-4">
          <span className="text-[10px] sm:text-[11px] text-[#8A8275] uppercase tracking-[0.18em] block">Order Reference Number</span>
          <span className="mt-1 block font-serif text-2xl sm:text-[1.75rem] font-bold text-[#17263D] tracking-wider">
            {order.orderNumber}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto print:hidden">
          <button
            onClick={() => onNavigate(`/track-order?orderNumber=${order.orderNumber}`)}
            className="btn-gold rounded-lg text-xs py-3.5 px-6 flex items-center justify-center gap-2 shadow-sm font-bold uppercase tracking-wider"
          >
            <Compass className="w-4 h-4" />
            <span>Track Order</span>
          </button>
          <button
            onClick={() => window.print()}
            className="btn-outline-gold rounded-lg text-xs py-3.5 px-6 flex items-center justify-center gap-2 font-bold uppercase tracking-wider"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>

      {/* Order details */}
      <div className="bg-white rounded-2xl border border-[#EEE9DF] p-5 sm:p-8 shadow-sm text-left">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-5 pb-5 sm:pb-6 border-b border-[#EEE9DF]">
          <div>
            <span className="text-[#A0988A] block text-[10px] uppercase tracking-wider">Estimated Delivery</span>
            <span className="font-bold text-[#17263D] text-[13px] sm:text-sm flex items-center gap-1.5 mt-1">
              <Calendar className="w-4 h-4 text-[#B99A63] shrink-0" />
              2 - 3 Business Days
            </span>
          </div>
          <div>
            <span className="text-[#A0988A] block text-[10px] uppercase tracking-wider">Shipping To</span>
            <span className="font-bold text-[#17263D] text-[13px] sm:text-sm flex items-center gap-1.5 mt-1">
              <MapPin className="w-4 h-4 text-[#B99A63] shrink-0" />
              <span className="min-w-0 break-words">{order.shippingCity}, {order.shippingProvince}</span>
            </span>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="text-[#A0988A] block text-[10px] uppercase tracking-wider">Payment Method</span>
            <span className="font-bold text-[#17263D] text-[13px] sm:text-sm flex items-center gap-1.5 mt-1">
              <Banknote className="w-4 h-4 text-[#B99A63] shrink-0" />
              {paymentLabel}
            </span>
          </div>
        </div>

        {/* Items */}
        <div className="pt-5 sm:pt-6">
          <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-[#17263D] mb-3 sm:mb-4">
            Order Items <span className="text-[#A0988A] font-sans font-normal normal-case tracking-normal">({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
          </h3>
          <ul className="divide-y divide-[#EEE9DF] border-y border-[#EEE9DF]">
            {order.items.map((it) => (
              <li key={it.id} className="flex items-start gap-3 sm:gap-4 py-4">
                {it.imageUrl ? (
                  <img
                    src={it.imageUrl}
                    alt={it.productName}
                    className="w-16 h-20 sm:w-20 sm:h-24 shrink-0 object-cover rounded-lg border border-[#EEE9DF] bg-[#F8F5EF]"
                  />
                ) : (
                  <div className="w-16 h-20 sm:w-20 sm:h-24 shrink-0 rounded-lg border border-[#EEE9DF] bg-[#F8F5EF] flex items-center justify-center">
                    <Package className="w-6 h-6 text-[#B99A63]" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-serif text-[15px] sm:text-base font-bold text-[#17263D] leading-snug break-words min-w-0">
                      {it.productName}
                    </h4>
                    <span className="shrink-0 font-bold text-[#17263D] text-sm sm:text-[15px] whitespace-nowrap">
                      {formatPkr(it.totalPrice)}
                    </span>
                  </div>
                  <dl className="mt-1.5 space-y-0.5 text-xs text-[#736B5E]">
                    {it.fabricType && (
                      <div><dt className="inline text-[#A0988A]">Fabric: </dt><dd className="inline">{it.fabricType}</dd></div>
                    )}
                    {it.colorName && (
                      <div className="flex items-center gap-1.5">
                        <dt className="text-[#A0988A]">Color:</dt>
                        <dd className="flex items-center gap-1.5 min-w-0">
                          {it.colorHex && (
                            <span className="w-3 h-3 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: it.colorHex }} />
                          )}
                          <span className="break-words">{it.colorName}</span>
                        </dd>
                      </div>
                    )}
                    {it.suitLength && (
                      <div><dt className="inline text-[#A0988A]">Length: </dt><dd className="inline">{it.suitLength}</dd></div>
                    )}
                  </dl>
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#F8F5EF] px-2 py-1 text-[11px] text-[#17263D]">
                    <span className="font-semibold">Qty: {it.quantity}</span>
                    {it.quantity > 1 && <span className="text-[#736B5E]">× {formatPkr(it.unitPrice)}</span>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Summary */}
        <div className="pt-5 sm:pt-6 sm:ml-auto sm:max-w-sm">
          <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-[#17263D] mb-3">Order Summary</h3>
          <div className="space-y-2.5 text-[13px] text-[#736B5E]">
            <div className="flex justify-between gap-4">
              <span>Subtotal</span>
              <span className="font-semibold text-[#17263D]">{formatPkr(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between gap-4 text-emerald-700">
                <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                <span className="font-semibold">-{formatPkr(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span>Delivery Charges</span>
              <span className="font-semibold text-[#17263D]">
                {order.deliveryCharges === 0 ? 'Free' : formatPkr(order.deliveryCharges)}
              </span>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-[#17263D] px-4 py-3.5">
            <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#E8DCC4]">Total Payable</span>
            <span className="font-serif text-xl sm:text-2xl font-bold text-[#D9BF8C] whitespace-nowrap">{formatPkr(order.totalAmount)}</span>
          </div>
          {order.paymentMethod === 'cod' && (
            <p className="mt-2 text-[11px] text-[#8A8275] text-right">Payable in cash on delivery.</p>
          )}
        </div>
      </div>

      <div className="text-center pt-1 print:hidden">
        <button
          onClick={() => onNavigate('/shop')}
          className="inline-flex items-center gap-1.5 text-xs uppercase font-semibold tracking-wider text-[#B99A63] hover:underline"
        >
          Continue Shopping <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
