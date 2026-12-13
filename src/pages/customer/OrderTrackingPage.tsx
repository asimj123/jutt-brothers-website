import React, { useState, useEffect } from 'react';
import {
  Search,
  Compass,
  Truck,
  CheckCircle2,
  Clock,
  Package,
  MapPin,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { apiRequest } from '../../utils/api';
import type { Order } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';

interface OrderTrackingPageProps {
  initialOrderNumber?: string;
  onNavigate: (path: string) => void;
}

export function OrderTrackingPage({ initialOrderNumber, onNavigate }: OrderTrackingPageProps) {
  const [orderNumberInput, setOrderNumberInput] = useState(initialOrderNumber || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const handleSearch = async (numToSearch: string) => {
    if (!numToSearch.trim()) return;
    setLoading(true);
    setError('');

    try {
      const data = await apiRequest<{ order: Order }>(
        `/api/storefront/orders/track/${encodeURIComponent(numToSearch.trim())}`,
        { method: 'GET' }
      );
      setOrder(data.order);
    } catch (err: any) {
      setError(err.message || 'Unable to locate order. Check the order number and matching phone or email.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber) {
      handleSearch(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  useEffect(() => {
    if (!order?.orderNumber) return;

    const refreshStatus = async () => {
      try {
        const data = await apiRequest<{ order: Order }>(
          `/api/storefront/orders/track/${encodeURIComponent(order.orderNumber)}`
        );
        setOrder(data.order);
        setLastUpdated(new Date());
      } catch {
        // Keep the last known status if a temporary network request fails.
      }
    };

    refreshStatus();
    const polling = window.setInterval(refreshStatus, 5000);
    return () => window.clearInterval(polling);
  }, [order?.orderNumber]);

  const timelineSteps = [
    { key: 'placed', label: 'Order Placed', desc: 'Received in system' },
    { key: 'confirmed', label: 'Order Confirmed', desc: 'Fabric reserved & verified' },
    { key: 'processing', label: 'Bespoke Packaging', desc: 'Cut 4.5m & boxed' },
    { key: 'dispatched', label: 'Courier Dispatch', desc: 'Handed to TCS / Leopards' },
    { key: 'shipped', label: 'In Transit', desc: 'En route to your city' },
    { key: 'delivered', label: 'Delivered', desc: 'Received at doorstep' },
  ];

  const getStepStatus = (stepKey: string, currentStatus: string) => {
    const orderRanks: Record<string, number> = {
      placed: 1,
      confirmed: 2,
      processing: 3,
      dispatched: 4,
      shipped: 5,
      out_for_delivery: 5,
      delivered: 6,
      cancelled: 0,
    };

    const currentRank = orderRanks[currentStatus] || 1;
    const stepRank = orderRanks[stepKey] || 1;

    if (currentStatus === 'cancelled') return 'cancelled';
    if (currentRank > stepRank) return 'completed';
    if (currentRank === stepRank) return 'current';
    return 'pending';
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8 text-left">
      {/* Header */}
      <div className="space-y-1">
        <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
          Real-Time Consignment Tracking
        </span>
        <h1 className="font-serif text-3xl font-bold text-[#17263D]">Track Your Order</h1>
        <p className="text-xs sm:text-sm text-[#736B5E]">
          Enter your order number, phone number, or email address.
        </p>
      </div>

      {/* Search Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSearch(orderNumberInput);
        }}
        className="bg-white rounded-2xl border border-[#EEE9DF] p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row gap-3 items-center"
      >
        <div className="relative flex-1 w-full">
          <input
            type="text"
            required
            value={orderNumberInput}
            onChange={(e) => setOrderNumberInput(e.target.value.toUpperCase())}
            placeholder="Order number, phone number, or email"
            className="w-full text-xs sm:text-sm p-3 pl-10 bg-[#F8F5EF] border border-[#EEE9DF] rounded-lg focus:outline-none focus:border-[#B99A63] font-mono tracking-wider text-[#17263D]"
          />
          <Compass className="w-4 h-4 text-[#B99A63] absolute left-3.5 top-3.5" />
        </div>

        <button
          type="submit"
          disabled={loading || !orderNumberInput.trim()}
          className="w-full sm:w-auto btn-gold text-xs py-3 px-8 uppercase tracking-wider font-bold whitespace-nowrap shadow-sm"
        >
          {loading ? 'Tracking...' : 'Track Parcel'}
        </button>
      </form>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Order Status Display */}
      {order && (
        <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 sm:p-8 shadow-sm space-y-8 animate-fadeIn">
          {/* Order Header Meta */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[#EEE9DF] gap-4">
            <div>
              <span className="text-[11px] text-[#A0988A] uppercase tracking-wider block">Order Reference</span>
              <h2 className="font-serif text-2xl font-bold text-[#17263D]">{order.orderNumber}</h2>
              <span className="text-xs text-[#736B5E]">Placed on {order.createdAt?.slice(0, 10)}</span>
            </div>

            <div className="flex flex-col sm:items-end gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#17263D] text-[#B99A63] border border-[#B99A63]/40">
                Status: {order.orderStatus.replace('_', ' ')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live update {lastUpdated ? `at ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'active'}
              </span>
            </div>
          </div>

          {/* Courier Tracking Banner */}
          {order.trackingNumber && (
            <div className="p-4 bg-[#F8F5EF] rounded-xl border border-[#EEE9DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <Truck className="w-5 h-5 text-[#B99A63] shrink-0" />
                <div>
                  <span className="font-bold text-[#17263D] block">
                    Courier: {order.trackingCourier || 'TCS Express'}
                  </span>
                  <span className="text-[#736B5E]">
                    Tracking Consignment #: <strong className="font-mono text-[#17263D]">{order.trackingNumber}</strong>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 6-Stage Timeline */}
          <div>
            <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-[#17263D] mb-6">
              Consignment Progress
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {timelineSteps.map((step, idx) => {
                const status = getStepStatus(step.key, order.orderStatus);
                return (
                  <div key={step.key} className="space-y-2 text-center md:text-left">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all mx-auto md:mx-0 ${
                        status === 'completed'
                          ? 'bg-emerald-600 text-white'
                          : status === 'current'
                          ? 'bg-[#B99A63] text-[#17263D] ring-4 ring-[#B99A63]/25 scale-110'
                          : 'bg-[#F8F5EF] text-[#A0988A] border border-[#EEE9DF]'
                      }`}
                    >
                      {status === 'completed' ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#17263D]">{step.label}</h4>
                      <p className="text-[10px] text-[#736B5E]">{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Destination & Ordered Items */}
          <div className="pt-6 border-t border-[#EEE9DF] grid grid-cols-1 md:grid-cols-2 gap-8 text-xs">
            <div>
              <h4 className="font-serif text-xs font-bold uppercase tracking-wider text-[#17263D] mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#B99A63]" />
                Delivery Destination
              </h4>
              <div className="p-3 bg-[#F8F5EF] rounded-lg border border-[#EEE9DF] text-[#736B5E] space-y-1">
                <div className="font-bold text-[#17263D]">{order.customerName}</div>
                <div>{order.customerPhone}</div>
                <div>{order.shippingAddress}</div>
                <div>
                  {order.shippingCity}, {order.shippingProvince}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-serif text-xs font-bold uppercase tracking-wider text-[#17263D] mb-2 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#B99A63]" />
                Enclosed Fabrics ({order.items.length})
              </h4>
              <div className="space-y-2">
                {order.items.map((it) => (
                  <div key={it.id} className="flex justify-between items-center p-2 rounded bg-[#F8F5EF] border border-[#EEE9DF]">
                    <div className="truncate max-w-[200px]">
                      <span className="font-bold text-[#17263D] block truncate">{it.productName}</span>
                      <span className="text-[10px] text-[#736B5E]">{it.colorName} • Qty: {it.quantity}</span>
                    </div>
                    <span className="font-bold text-[#17263D]">{formatPkr(it.totalPrice)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
