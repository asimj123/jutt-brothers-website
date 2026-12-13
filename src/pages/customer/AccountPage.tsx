import React, { useState, useEffect } from 'react';
import {
  User,
  Package,
  MapPin,
  Phone,
  Mail,
  LogOut,
  Compass,
  ArrowRight,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../utils/api';
import type { Order } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';

interface AccountPageProps {
  onNavigate: (path: string) => void;
}

export function AccountPage({ onNavigate }: AccountPageProps) {
  const { user, logout, refreshUser } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Profile Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [province, setProvince] = useState(user?.province || 'Punjab');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setCity(user.city || '');
      setProvince(user.province || 'Punjab');
    }

    const fetchMyOrders = async () => {
      setLoadingOrders(true);
      try {
        const data = await apiRequest<{ orders: Order[] }>('/api/auth/my-orders');
        setOrders(data.orders || []);
      } catch {
        setOrders([]);
      } finally {
        setLoadingOrders(false);
      }
    };

    fetchMyOrders();
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-[#17263D]">Sign In to Your Account</h2>
        <p className="text-xs text-[#736B5E]">Please sign in to view your order history and saved delivery addresses.</p>
        <button onClick={() => onNavigate('/')} className="btn-gold text-xs py-2.5 px-6">
          Return to Home
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, address, city, province }),
      });
      await refreshUser();
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10 text-left">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[#EEE9DF] gap-4">
        <div>
          <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
            Gentleman Profile
          </span>
          <h1 className="font-serif text-3xl font-bold text-[#17263D]">{user.name}</h1>
          <p className="text-xs text-[#736B5E] mt-0.5">{user.email} • Member since {user.createdAt?.slice(0, 7)}</p>
        </div>

        <div className="flex items-center gap-3">
          {(user.role === 'admin' || user.role === 'owner') && (
            <button
              onClick={() => onNavigate('/admin')}
              className="btn-gold text-xs py-2 px-4 shadow-sm uppercase tracking-wider font-bold"
            >
              Open Admin Dashboard
            </button>
          )}

          <button
            onClick={async () => {
              await logout();
              onNavigate('/');
            }}
            className="p-2 border border-[#EEE9DF] rounded-lg text-[#736B5E] hover:text-red-700 hover:bg-white text-xs flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card (1 col) */}
        <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-5 h-fit">
          <div className="flex items-center justify-between pb-3 border-b border-[#EEE9DF]">
            <h3 className="font-serif text-base font-bold text-[#17263D] flex items-center gap-2">
              <User className="w-4 h-4 text-[#B99A63]" />
              Shipping Information
            </h3>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="text-xs text-[#B99A63] font-semibold hover:underline"
            >
              {isEditing ? 'Cancel' : 'Edit'}
            </button>
          </div>

          {saveSuccess && (
            <div className="p-2 bg-emerald-50 text-emerald-800 rounded text-xs flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>Profile updated successfully</span>
            </div>
          )}

          {isEditing ? (
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Street Address</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <button type="submit" className="w-full btn-navy text-xs py-2">
                Save Profile
              </button>
            </form>
          ) : (
            <div className="space-y-3 text-xs text-[#736B5E]">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#A0988A]" />
                <span>{user.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#A0988A]" />
                <span>{user.phone || 'No phone number saved'}</span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#A0988A] mt-0.5 shrink-0" />
                <span>
                  {user.address ? (
                    `${user.address}, ${user.city || 'Lahore'}, ${user.province || 'Punjab'}`
                  ) : (
                    <span className="italic text-[#A0988A]">No default address configured</span>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Orders History Table (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#17263D] flex items-center gap-2 pb-3 border-b border-[#EEE9DF]">
              <Package className="w-5 h-5 text-[#B99A63]" />
              My Orders & Tailoring History ({orders.length})
            </h3>

            {loadingOrders ? (
              <div className="py-12 text-center text-xs text-[#736B5E]">Loading your orders...</div>
            ) : orders.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <Package className="w-10 h-10 text-[#A0988A] mx-auto" />
                <h4 className="font-serif text-base font-bold text-[#17263D]">No Orders Yet</h4>
                <p className="text-xs text-[#736B5E]">You haven't placed an order yet.</p>
                <button onClick={() => onNavigate('/shop')} className="btn-gold text-xs py-2 px-5">
                  Browse Fabric Catalog
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl bg-[#F8F5EF] border border-[#EEE9DF] space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#17263D] text-sm block">
                          {ord.orderNumber}
                        </span>
                        <span className="text-[#A0988A]">Placed: {ord.createdAt?.slice(0, 10)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-serif font-bold text-sm text-[#17263D]">
                          {formatPkr(ord.totalAmount)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] uppercase font-bold bg-[#17263D] text-[#B99A63]">
                          {ord.orderStatus.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Items snippet */}
                    <div className="space-y-1.5 text-xs text-[#736B5E] pt-2 border-t border-black/5">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.quantity}x {it.productName} ({it.colorName})
                          </span>
                          <span className="font-semibold text-[#17263D]">{formatPkr(it.totalPrice)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-[11px] text-[#A0988A]">
                        {ord.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Paid'}
                      </span>
                      <button
                        onClick={() => onNavigate(`/track-order?orderNumber=${ord.orderNumber}`)}
                        className="text-xs text-[#B99A63] hover:underline font-semibold flex items-center gap-1"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Track Consignment</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
