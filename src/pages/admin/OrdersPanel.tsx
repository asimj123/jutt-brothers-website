import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Printer, Trash2, RefreshCw, Eye, Filter, X, Package, Radio } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import type { Order, WebsiteSettings } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';
import { btn, inputCls, Field, Modal, PageHeader, Spinner, formatDateTime, toDate, useAdminUi } from './adminUi';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, printInvoices } from './invoice';

const POLL_MS = 15000;

const STATUS_STYLES: Record<string, string> = {
  placed: 'bg-blue-50 text-blue-800 border-blue-200',
  confirmed: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  processing: 'bg-amber-50 text-amber-800 border-amber-200',
  dispatched: 'bg-purple-50 text-purple-800 border-purple-200',
  shipped: 'bg-purple-50 text-purple-800 border-purple-200',
  out_for_delivery: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};
const PAY_STYLES: Record<string, string> = {
  pending: 'text-amber-700',
  paid: 'text-emerald-700',
  failed: 'text-red-700',
  refunded: 'text-[#736B5E]',
};

type SortKey = 'newest' | 'oldest' | 'total_desc' | 'total_asc' | 'name';

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

interface OrdersPanelProps {
  settings: WebsiteSettings | null;
  onNewOrders?: (count: number) => void;
}

export function OrdersPanel({ settings, onNewOrders }: OrdersPanelProps) {
  const { notify, confirm } = useAdminUi();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [freshIds, setFreshIds] = useState<Set<number>>(new Set());
  const knownIds = useRef<Set<number> | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [method, setMethod] = useState('all');
  const [payStatus, setPayStatus] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDateStr, setToDateStr] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [showFilters, setShowFilters] = useState(false);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [viewing, setViewing] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (mode: 'initial' | 'manual' | 'poll') => {
      if (mode === 'manual') setRefreshing(true);
      try {
        const data = await apiRequest<{ orders: Order[] }>('/api/admin/orders');
        const list = data.orders || [];
        if (knownIds.current) {
          const newOnes = list.filter((o) => !knownIds.current!.has(o.id));
          if (newOnes.length > 0) {
            notify(
              newOnes.length === 1 ? `New order received: ${newOnes[0].orderNumber}` : `${newOnes.length} new orders received`
            );
            setFreshIds((prev) => new Set([...prev, ...newOnes.map((o) => o.id)]));
            onNewOrders?.(newOnes.length);
          }
        }
        knownIds.current = new Set(list.map((o) => o.id));
        setOrders(list);
        // Drop selections for orders that no longer exist.
        setSelected((prev) => new Set([...prev].filter((id) => knownIds.current!.has(id))));
        setLoadError('');
        setLastSync(new Date());
      } catch (err: any) {
        if (mode !== 'poll') setLoadError(err?.message || 'Could not load orders.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notify, onNewOrders]
  );

  // Live updates: poll for new/changed orders while the page is open.
  useEffect(() => {
    load('initial');
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') load('poll');
    }, POLL_MS);
    const onFocus = () => load('poll');
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/[^0-9]/g, '');
    let from: Date | null = null;
    let to: Date | null = null;
    const today = startOfDay(new Date());
    if (datePreset === 'today') from = today;
    else if (datePreset === '7d') from = new Date(today.getTime() - 6 * 86400000);
    else if (datePreset === '30d') from = new Date(today.getTime() - 29 * 86400000);
    else if (datePreset === 'custom') {
      if (fromDate) from = startOfDay(new Date(fromDate + 'T00:00:00'));
      if (toDateStr) to = new Date(new Date(toDateStr + 'T00:00:00').getTime() + 86400000);
    }

    const list = orders.filter((o) => {
      if (status !== 'all' && o.orderStatus !== status) return false;
      if (method !== 'all' && o.paymentMethod !== method) return false;
      if (payStatus !== 'all' && o.paymentStatus !== payStatus) return false;
      const created = toDate(o.createdAt);
      if (from && created < from) return false;
      if (to && created >= to) return false;
      if (q) {
        const hay = [o.orderNumber, o.customerName, o.customerEmail, o.customerPhone, o.shippingCity, ...o.items.map((i) => i.productName)]
          .join(' ')
          .toLowerCase();
        const phoneMatch = qDigits.length >= 4 && o.customerPhone.replace(/[^0-9]/g, '').includes(qDigits);
        if (!hay.includes(q) && !phoneMatch) return false;
      }
      return true;
    });

    const byDate = (o: Order) => toDate(o.createdAt).getTime();
    list.sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return byDate(a) - byDate(b);
        case 'total_desc':
          return b.totalAmount - a.totalAmount;
        case 'total_asc':
          return a.totalAmount - b.totalAmount;
        case 'name':
          return a.customerName.localeCompare(b.customerName);
        default:
          return byDate(b) - byDate(a);
      }
    });
    return list;
  }, [orders, search, status, method, payStatus, datePreset, fromDate, toDateStr, sort]);

  const filteredRevenue = filtered.filter((o) => o.orderStatus !== 'cancelled').reduce((s, o) => s + o.totalAmount, 0);
  const activeFilters = [status, method, payStatus, datePreset].filter((v) => v !== 'all').length + (search ? 1 : 0);
  const allVisibleSelected = filtered.length > 0 && filtered.every((o) => selected.has(o.id));
  const selectedOrders = orders.filter((o) => selected.has(o.id));

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected((prev) => {
      if (allVisibleSelected) {
        const next = new Set(prev);
        filtered.forEach((o) => next.delete(o.id));
        return next;
      }
      return new Set([...prev, ...filtered.map((o) => o.id)]);
    });

  const clearFilters = () => {
    setSearch('');
    setStatus('all');
    setMethod('all');
    setPayStatus('all');
    setDatePreset('all');
    setFromDate('');
    setToDateStr('');
  };

  const updateOrder = async (order: Order, patch: Partial<Pick<Order, 'orderStatus' | 'paymentStatus' | 'trackingCourier' | 'trackingNumber' | 'notes'>>) => {
    const res = await apiRequest<{ order: Order }>(`/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
    return res.order;
  };

  const quickStatus = async (order: Order, orderStatus: string) => {
    try {
      await updateOrder(order, { orderStatus: orderStatus as Order['orderStatus'] });
      notify(`${order.orderNumber} marked as ${ORDER_STATUS_LABELS[orderStatus]}`);
    } catch (err: any) {
      notify(err.message || 'Could not update the order status.', 'error');
    }
  };

  const deleteOrders = async (targets: Order[]) => {
    if (targets.length === 0) return;
    const ok = await confirm({
      title: targets.length === 1 ? 'Delete this order?' : `Delete ${targets.length} orders?`,
      message: (
        <>
          {targets.length === 1 ? (
            <>
              Order <strong>{targets[0].orderNumber}</strong> from {targets[0].customerName} will be permanently deleted.
            </>
          ) : (
            <>The selected orders will be permanently deleted.</>
          )}{' '}
          This cannot be undone.
        </>
      ),
      confirmLabel: targets.length === 1 ? 'Delete order' : `Delete ${targets.length} orders`,
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      if (targets.length === 1) {
        await apiRequest(`/api/admin/orders/${targets[0].id}`, { method: 'DELETE' });
      } else {
        await apiRequest('/api/admin/orders/bulk-delete', { method: 'POST', body: JSON.stringify({ ids: targets.map((o) => o.id) }) });
      }
      const gone = new Set(targets.map((o) => o.id));
      setOrders((prev) => prev.filter((o) => !gone.has(o.id)));
      knownIds.current = new Set([...(knownIds.current ?? [])].filter((id) => !gone.has(id)));
      setSelected((prev) => new Set([...prev].filter((id) => !gone.has(id))));
      if (viewing && gone.has(viewing.id)) setViewing(null);
      notify(targets.length === 1 ? 'Order deleted.' : `${targets.length} orders deleted.`);
    } catch (err: any) {
      notify(err.message || 'Could not delete. Please try again.', 'error');
      load('manual');
    } finally {
      setBusy(false);
    }
  };

  const print = (list: Order[]) => {
    if (list.length === 0) return;
    if (!printInvoices(list, settings)) notify('Allow pop-ups for this site to print invoices.', 'error');
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Every order placed on the website appears here automatically."
        actions={
          <>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1.5">
              <Radio className="w-3.5 h-3.5" /> Live{lastSync ? ` · updated ${lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </span>
            <button onClick={() => load('manual')} className={btn.secondary} disabled={refreshing}>
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </>
        }
      />

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          { label: 'Showing', value: String(filtered.length), sub: `of ${orders.length} orders` },
          { label: 'New / unconfirmed', value: String(orders.filter((o) => o.orderStatus === 'placed').length), sub: 'need attention' },
          { label: 'Payment pending', value: String(orders.filter((o) => o.paymentStatus === 'pending' && o.orderStatus !== 'cancelled').length), sub: 'orders' },
          { label: 'Revenue (shown)', value: formatPkr(filteredRevenue), sub: 'excl. cancelled' },
        ].map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-[#EEE9DF] p-3 sm:p-4">
            <div className="text-[10px] sm:text-[11px] uppercase font-bold tracking-wider text-[#A0988A]">{c.label}</div>
            <div className="font-serif text-xl sm:text-2xl font-bold text-[#17263D] mt-0.5 truncate">{c.value}</div>
            <div className="text-[11px] text-[#8A8275]">{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Search + filters */}
      <div className="bg-white rounded-xl border border-[#EEE9DF] p-3 sm:p-4 mb-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A0988A] absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, name, phone, email, city or product"
              className={`${inputCls} pl-9`}
              aria-label="Search orders"
            />
          </div>
          <div className="flex gap-2">
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`${inputCls} sm:w-48`} aria-label="Sort orders">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="total_desc">Highest total</option>
              <option value="total_asc">Lowest total</option>
              <option value="name">Customer A–Z</option>
            </select>
            <button onClick={() => setShowFilters((v) => !v)} className={`${btn.secondary} lg:hidden shrink-0`} aria-expanded={showFilters}>
              <Filter className="w-4 h-4" />
              {activeFilters > 0 && <span className="bg-[#B99A63] text-[#17263D] rounded-full text-[10px] px-1.5">{activeFilters}</span>}
            </button>
          </div>
        </div>

        <div className={`${showFilters ? 'grid' : 'hidden'} lg:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2`}>
          <select value={datePreset} onChange={(e) => setDatePreset(e.target.value)} className={inputCls} aria-label="Filter by date">
            <option value="all">Any date</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom range…</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls} aria-label="Filter by order status">
            <option value="all">All order statuses</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls} aria-label="Filter by payment method">
            <option value="all">All payment methods</option>
            {Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select value={payStatus} onChange={(e) => setPayStatus(e.target.value)} className={inputCls} aria-label="Filter by payment status">
            <option value="all">All payment statuses</option>
            {Object.entries(PAYMENT_STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          {datePreset === 'custom' && (
            <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-2 gap-2">
              <Field label="From">
                <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={inputCls} />
              </Field>
              <Field label="To">
                <input type="date" value={toDateStr} onChange={(e) => setToDateStr(e.target.value)} className={inputCls} />
              </Field>
            </div>
          )}
        </div>
        {activeFilters > 0 && (
          <button onClick={clearFilters} className="text-xs text-[#B99A63] font-semibold hover:underline inline-flex items-center gap-1">
            <X className="w-3 h-3" /> Clear search & filters
          </button>
        )}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="sticky top-14 lg:top-0 z-20 mb-3 bg-[#17263D] text-white rounded-xl px-4 py-3 flex flex-wrap items-center gap-2 justify-between shadow-lg">
          <span className="text-sm font-semibold">{selected.size} selected</span>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => print(selectedOrders)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white/10 hover:bg-white/20 text-sm">
              <Printer className="w-4 h-4" /> Print invoices
            </button>
            <button
              onClick={() => deleteOrders(selectedOrders)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-red-600 hover:bg-red-700 text-sm font-semibold disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
            <button onClick={() => setSelected(new Set())} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md hover:bg-white/10 text-sm">
              Clear
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-16 flex justify-center text-[#B99A63]">
          <Spinner className="w-7 h-7" />
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center space-y-3">
          <p className="text-sm text-red-700">{loadError}</p>
          <button onClick={() => load('manual')} className={btn.secondary}>
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-12 text-center">
          <Package className="w-10 h-10 text-[#B99A63] mx-auto mb-3" />
          <p className="font-serif text-lg font-bold text-[#17263D]">{orders.length === 0 ? 'No orders yet' : 'No orders match'}</p>
          <p className="text-sm text-[#736B5E] mt-1">
            {orders.length === 0 ? 'Orders placed on the website will appear here automatically.' : 'Try clearing the search or filters.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#EEE9DF] overflow-hidden">
          {/* Select all */}
          <div className="flex items-center gap-3 px-4 py-2.5 border-b border-[#EEE9DF] bg-[#FBF9F5] text-xs text-[#736B5E]">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleAll}
              className="w-4 h-4 accent-[#17263D]"
              aria-label="Select all orders shown"
            />
            <span>Select all {filtered.length} shown</span>
          </div>

          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[#8A8275] border-b border-[#EEE9DF]">
                  <th className="w-10 px-4 py-2.5" />
                  <th className="px-2 py-2.5">Order</th>
                  <th className="px-2 py-2.5">Customer</th>
                  <th className="px-2 py-2.5">Products</th>
                  <th className="px-2 py-2.5 text-right">Total</th>
                  <th className="px-2 py-2.5">Payment</th>
                  <th className="px-2 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr
                    key={o.id}
                    className={`border-b border-[#F1ECE3] last:border-0 align-top hover:bg-[#FBF9F5] ${selected.has(o.id) ? 'bg-[#F8F5EF]' : ''} ${
                      freshIds.has(o.id) ? 'bg-amber-50/60' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggle(o.id)} className="w-4 h-4 accent-[#17263D]" aria-label={`Select ${o.orderNumber}`} />
                    </td>
                    <td className="px-2 py-3">
                      <button onClick={() => setViewing(o)} className="font-semibold text-[#17263D] hover:text-[#B99A63] whitespace-nowrap">
                        {o.orderNumber}
                      </button>
                      {freshIds.has(o.id) && <span className="ml-1.5 text-[9px] uppercase font-bold bg-[#B99A63] text-[#17263D] rounded px-1.5 py-0.5">New</span>}
                      <div className="text-xs text-[#8A8275] whitespace-nowrap">{formatDateTime(o.createdAt)}</div>
                    </td>
                    <td className="px-2 py-3 max-w-[200px]">
                      <div className="font-medium text-[#17263D] truncate">{o.customerName}</div>
                      <div className="text-xs text-[#8A8275]">{o.customerPhone}</div>
                      <div className="text-xs text-[#8A8275] truncate">{o.shippingCity}</div>
                    </td>
                    <td className="px-2 py-3 max-w-[240px]">
                      {o.items.slice(0, 2).map((it) => (
                        <div key={it.id} className="text-xs text-[#3A3A3A] truncate">
                          {it.quantity} × {it.productName}
                        </div>
                      ))}
                      {o.items.length > 2 && <div className="text-xs text-[#8A8275]">+{o.items.length - 2} more</div>}
                    </td>
                    <td className="px-2 py-3 text-right font-semibold text-[#17263D] whitespace-nowrap">{formatPkr(o.totalAmount)}</td>
                    <td className="px-2 py-3 whitespace-nowrap">
                      <div className="text-xs">{PAYMENT_METHOD_LABELS[o.paymentMethod] || o.paymentMethod}</div>
                      <div className={`text-xs font-semibold ${PAY_STYLES[o.paymentStatus] || ''}`}>{PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus}</div>
                    </td>
                    <td className="px-2 py-3">
                      <select
                        value={o.orderStatus}
                        onChange={(e) => quickStatus(o, e.target.value)}
                        className={`text-xs font-semibold rounded-md border px-2 py-1.5 ${STATUS_STYLES[o.orderStatus] || ''}`}
                        aria-label={`Status for ${o.orderNumber}`}
                      >
                        {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setViewing(o)} className={btn.icon} title="View details" aria-label="View details">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => print([o])} className={btn.icon} title="Print invoice" aria-label="Print invoice">
                          <Printer className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteOrders([o])} className={`${btn.icon} hover:!text-red-600`} title="Delete order" aria-label="Delete order">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile / tablet cards */}
          <ul className="lg:hidden divide-y divide-[#F1ECE3]">
            {filtered.map((o) => (
              <li key={o.id} className={`p-4 ${selected.has(o.id) ? 'bg-[#F8F5EF]' : ''} ${freshIds.has(o.id) ? 'bg-amber-50/60' : ''}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggle(o.id)} className="w-5 h-5 mt-0.5 accent-[#17263D] shrink-0" aria-label={`Select ${o.orderNumber}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => setViewing(o)} className="font-semibold text-[#17263D] text-left">
                        {o.orderNumber}
                        {freshIds.has(o.id) && <span className="ml-1.5 text-[9px] uppercase font-bold bg-[#B99A63] text-[#17263D] rounded px-1.5 py-0.5">New</span>}
                      </button>
                      <span className="font-semibold text-[#17263D] whitespace-nowrap">{formatPkr(o.totalAmount)}</span>
                    </div>
                    <div className="text-xs text-[#8A8275]">{formatDateTime(o.createdAt)}</div>
                    <div className="text-sm text-[#17263D] mt-1.5 truncate">
                      {o.customerName} · <span className="text-[#736B5E]">{o.customerPhone}</span>
                    </div>
                    <div className="text-xs text-[#736B5E] truncate">
                      {o.items.map((i) => `${i.quantity} × ${i.productName}`).join(', ')}
                    </div>
                    <div className="text-xs mt-1">
                      {PAYMENT_METHOD_LABELS[o.paymentMethod]} ·{' '}
                      <span className={`font-semibold ${PAY_STYLES[o.paymentStatus] || ''}`}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                      <select
                        value={o.orderStatus}
                        onChange={(e) => quickStatus(o, e.target.value)}
                        className={`flex-1 min-w-0 text-xs font-semibold rounded-md border px-2 py-2 ${STATUS_STYLES[o.orderStatus] || ''}`}
                        aria-label={`Status for ${o.orderNumber}`}
                      >
                        {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button onClick={() => setViewing(o)} className={btn.icon} aria-label="View details">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button onClick={() => print([o])} className={btn.icon} aria-label="Print invoice">
                        <Printer className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteOrders([o])} className={`${btn.icon} hover:!text-red-600`} aria-label="Delete order">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {viewing && (
        <OrderDetail
          order={orders.find((o) => o.id === viewing.id) || viewing}
          onClose={() => setViewing(null)}
          onSave={async (patch) => {
            const updated = await updateOrder(viewing, patch);
            setViewing(updated);
          }}
          onDelete={() => deleteOrders([viewing])}
          onPrint={() => print([viewing])}
        />
      )}
    </div>
  );
}

function OrderDetail({
  order,
  onClose,
  onSave,
  onDelete,
  onPrint,
}: {
  order: Order;
  onClose: () => void;
  onSave: (patch: any) => Promise<void>;
  onDelete: () => void;
  onPrint: () => void;
}) {
  const { notify } = useAdminUi();
  const [form, setForm] = useState({
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    trackingCourier: order.trackingCourier || '',
    trackingNumber: order.trackingNumber || '',
    notes: order.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const dirty =
    form.orderStatus !== order.orderStatus ||
    form.paymentStatus !== order.paymentStatus ||
    form.trackingCourier !== (order.trackingCourier || '') ||
    form.trackingNumber !== (order.trackingNumber || '') ||
    form.notes !== (order.notes || '');

  const save = async () => {
    setSaving(true);
    try {
      await onSave(form);
      notify(`Order ${order.orderNumber} updated.`);
    } catch (err: any) {
      notify(err.message || 'Could not save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Order ${order.orderNumber}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onDelete} className={`${btn.secondary} sm:mr-auto !text-red-600`}>
            <Trash2 className="w-4 h-4" /> Delete
          </button>
          <button onClick={onPrint} className={btn.secondary}>
            <Printer className="w-4 h-4" /> Print invoice
          </button>
          <button onClick={save} disabled={!dirty || saving} className={btn.primary}>
            {saving && <Spinner />} Save changes
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-xl border border-[#EEE9DF]">
            <div className="px-4 py-3 border-b border-[#EEE9DF] text-xs font-bold uppercase tracking-wider text-[#8A8275]">
              Products ({order.items.reduce((s, i) => s + i.quantity, 0)} items)
            </div>
            <ul className="divide-y divide-[#F1ECE3]">
              {order.items.map((it) => (
                <li key={it.id} className="p-4 flex gap-3">
                  <div className="w-14 h-16 rounded-md bg-[#F8F5EF] overflow-hidden shrink-0">
                    {it.imageUrl && <img src={it.imageUrl} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#17263D] text-sm">{it.productName}</div>
                    <div className="text-xs text-[#8A8275]">
                      {it.productSku}
                      {it.colorName && (
                        <>
                          {' · '}
                          <span className="inline-block w-2.5 h-2.5 rounded-full border border-black/20 align-middle" style={{ backgroundColor: it.colorHex }} />{' '}
                          {it.colorName}
                        </>
                      )}
                    </div>
                    <div className="text-xs text-[#736B5E] mt-1">
                      {it.quantity} × {formatPkr(it.unitPrice)}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-[#17263D] whitespace-nowrap">{formatPkr(it.totalPrice)}</div>
                </li>
              ))}
            </ul>
            <dl className="px-4 py-3 border-t border-[#EEE9DF] text-sm space-y-1">
              <div className="flex justify-between">
                <dt className="text-[#736B5E]">Subtotal</dt>
                <dd>{formatPkr(order.subtotal)}</dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#736B5E]">Discount {order.couponCode && `(${order.couponCode})`}</dt>
                  <dd>− {formatPkr(order.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#736B5E]">Delivery</dt>
                <dd>{order.deliveryCharges > 0 ? formatPkr(order.deliveryCharges) : 'Free'}</dd>
              </div>
              <div className="flex justify-between font-bold text-[#17263D] text-base pt-1 border-t border-[#EEE9DF]">
                <dt>Total</dt>
                <dd>{formatPkr(order.totalAmount)}</dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 text-sm space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8A8275] mb-1">Customer</div>
              <div className="font-semibold text-[#17263D]">{order.customerName}</div>
              <a href={`tel:${order.customerPhone}`} className="block text-[#17263D] hover:underline">
                {order.customerPhone}
              </a>
              {order.customerEmail && (
                <a href={`mailto:${order.customerEmail}`} className="block text-[#17263D] hover:underline break-all">
                  {order.customerEmail}
                </a>
              )}
            </div>
            <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 text-sm space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8A8275] mb-1">Delivery address</div>
              <div className="text-[#17263D] whitespace-pre-line">{order.shippingAddress}</div>
              <div className="text-[#17263D]">{[order.shippingCity, order.shippingProvince, order.shippingPostalCode].filter(Boolean).join(', ')}</div>
              {order.deliveryInstructions && <div className="text-xs text-[#736B5E] pt-1">Note: {order.deliveryInstructions}</div>}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-3">
            <div className="text-xs text-[#736B5E]">
              Placed {formatDateTime(order.createdAt)}
              <br />
              Payment method: <strong className="text-[#17263D]">{PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}</strong>
            </div>
            <Field label="Order status">
              <select value={form.orderStatus} onChange={(e) => setForm({ ...form, orderStatus: e.target.value as any })} className={inputCls}>
                {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Payment status">
              <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as any })} className={inputCls}>
                {Object.entries(PAYMENT_STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Courier">
              <input value={form.trackingCourier} onChange={(e) => setForm({ ...form, trackingCourier: e.target.value })} placeholder="e.g. TCS" className={inputCls} />
            </Field>
            <Field label="Tracking number">
              <input value={form.trackingNumber} onChange={(e) => setForm({ ...form, trackingNumber: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Internal notes">
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className={inputCls} />
            </Field>
          </div>
        </div>
      </div>
    </Modal>
  );
}
