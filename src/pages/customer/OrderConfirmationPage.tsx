import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Printer,
  Compass,
  ArrowRight,
  Package,
  Truck,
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
        <p className="text-sm text-[#736B5E]">Generating your luxury order invoice...</p>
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

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Success Banner */}
      <div className="bg-white rounded-2xl border border-[#EEE9DF] p-8 sm:p-12 shadow-md text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 mx-auto flex items-center justify-center border border-emerald-200">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63] block">
          Order Confirmed & Received
        </span>

        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#17263D]">
          Thank You, {order.customerName}
        </h1>

        <p className="text-xs sm:text-sm text-[#736B5E] max-w-lg mx-auto leading-relaxed">
          Your order has been recorded. Our master textile dispatchers are preparing your suit lengths in luxury presentation boxes with matching buttons and collar tags.
        </p>

        <div className="inline-block bg-[#F8F5EF] border border-[#EEE9DF] rounded-xl px-6 py-3 mt-2">
          <span className="text-[11px] text-[#A0988A] uppercase tracking-wider block">Order Reference Number</span>
          <span className="font-serif text-xl sm:text-2xl font-bold text-[#17263D] tracking-wider">
            {order.orderNumber}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <button
            onClick={() => onNavigate(`/track-order?orderNumber=${order.orderNumber}`)}
            className="btn-gold text-xs py-2.5 px-6 flex items-center gap-2 shadow-sm font-bold uppercase tracking-wider"
          >
            <Compass className="w-4 h-4" />
            <span>Track Order Status</span>
          </button>

          <button
            onClick={() => window.print()}
            className="btn-outline-gold text-xs py-2.5 px-6 flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>

      {/* Invoice Details Card */}
      <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 sm:p-8 shadow-sm space-y-6 text-left">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-6 border-b border-[#EEE9DF] text-xs">
          <div>
            <span className="text-[#A0988A] block text-[10px] uppercase tracking-wider">Estimated Delivery</span>
            <span className="font-bold text-[#17263D] text-sm flex items-center gap-1.5 mt-0.5">
              <Calendar className="w-4 h-4 text-[#B99A63]" />
              2 - 3 Business Days
            </span>
          </div>

          <div>
            <span className="text-[#A0988A] block text-[10px] uppercase tracking-wider">Shipping Destination</span>
            <span className="font-bold text-[#17263D] text-sm flex items-center gap-1.5 mt-0.5">
              <MapPin className="w-4 h-4 text-[#B99A63]" />
              {order.shippingCity}, {order.shippingProvince}
            </span>
          </div>

          <div>
            <span className="text-[#A0988A] block text-[10px] uppercase tracking-wider">Payment Method</span>
            <span className="font-bold text-[#17263D] text-sm uppercase mt-0.5 block">
              {order.paymentMethod === 'cod'
                ? 'Cash on Delivery (COD)'
                : order.paymentMethod === 'card'
                ? 'Online Card Payment'
                : 'Direct Bank Transfer'}
            </span>
          </div>
        </div>

        {/* Ordered items table */}
        <div>
          <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-[#17263D] mb-4">
            Fabric Items
          </h3>
          <div className="space-y-3">
            {order.items.map((it) => (
              <div key={it.id} className="flex items-center justify-between p-3 rounded-lg bg-[#F8F5EF] text-xs">
                <div className="flex items-center gap-3">
                  <img
                    src={it.imageUrl}
                    alt={it.productName}
                    className="w-12 h-14 object-cover rounded border border-[#EEE9DF] bg-white"
                  />
                  <div>
                    <h4 className="font-serif font-bold text-[#17263D]">{it.productName}</h4>
                    <span className="text-[11px] text-[#736B5E]">
                      {it.fabricType} • {it.colorName} • Qty: {it.quantity}
                    </span>
                  </div>
                </div>
                <div className="font-bold text-[#17263D] text-sm">
                  {formatPkr(it.totalPrice)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="pt-4 border-t border-[#EEE9DF] flex flex-col items-end space-y-1.5 text-xs text-[#736B5E]">
          <div className="flex justify-between w-64">
            <span>Subtotal:</span>
            <span className="font-semibold text-[#17263D]">{formatPkr(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between w-64 text-emerald-700">
              <span>Discount ({order.couponCode}):</span>
              <span>-{formatPkr(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between w-64">
            <span>Nationwide Delivery:</span>
            <span className="font-semibold text-[#17263D]">
              {order.deliveryCharges === 0 ? 'COMPLIMENTARY' : formatPkr(order.deliveryCharges)}
            </span>
          </div>
          <div className="flex justify-between w-64 text-sm font-bold text-[#17263D] pt-2 border-t border-[#EEE9DF]">
            <span>Total Payable:</span>
            <span className="font-serif text-lg">{formatPkr(order.totalAmount)}</span>
          </div>
        </div>
      </div>

      <div className="text-center pt-4">
        <button
          onClick={() => onNavigate('/shop')}
          className="text-xs uppercase font-semibold tracking-wider text-[#B99A63] hover:underline"
        >
          &larr; Continue Exploring JUTT BROTHERS Collection
        </button>
      </div>
    </div>
  );
}
