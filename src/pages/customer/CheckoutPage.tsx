import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Truck,
  CreditCard,
  Banknote,
  Building,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { useStorefront } from '../../contexts/StorefrontContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatPkr } from '../../utils/fabricEngine';
import { apiRequest } from '../../utils/api';

interface CheckoutPageProps {
  onNavigate: (path: string) => void;
}

export function CheckoutPage({ onNavigate }: CheckoutPageProps) {
  const { items, summary, appliedCoupon, clearCart } = useCart();
  const { settings } = useStorefront();
  const { user } = useAuth();

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(user?.address || '');
  const [shippingCity, setShippingCity] = useState(user?.city || '');
  const [shippingProvince, setShippingProvince] = useState(user?.province || '');
  const [shippingPostalCode, setShippingPostalCode] = useState(user?.postalCode || '');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card' | 'bank_transfer'>('cod');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!user) {
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setShippingAddress('');
      setShippingCity('');
      setShippingProvince('');
      setShippingPostalCode('');
      return;
    }

    setCustomerName(user.name || '');
    setCustomerEmail(user.email || '');
    setCustomerPhone(user.phone || '');
    setShippingAddress(user.address || '');
    setShippingCity(user.city || '');
    setShippingProvince(user.province || '');
    setShippingPostalCode(user.postalCode || '');
  }, [user]);

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-[#17263D]">Your Shopping Bag is Empty</h2>
        <p className="text-xs text-[#736B5E]">Add luxury unstitched fabrics before checking out.</p>
        <button onClick={() => onNavigate('/shop')} className="btn-gold text-xs py-2.5 px-6">
          Explore Fabrics
        </button>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim()) {
      setErrorMessage('Please complete all required shipping fields (Name, Phone, Address).');
      return;
    }

    setLoading(true);

    try {
      const orderPayload = {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        shippingCity: shippingCity.trim(),
        shippingProvince: shippingProvince.trim(),
        shippingPostalCode: shippingPostalCode.trim(),
        deliveryInstructions: deliveryInstructions.trim(),
        paymentMethod,
        couponCode: appliedCoupon?.code || undefined,
        items: items.map((it) => ({
          productId: it.productId,
          colorName: it.colorName,
          colorHex: it.colorHex,
          quantity: it.quantity,
        })),
      };

      const res = await apiRequest<{
        success: boolean;
        orderNumber: string;
      }>('/api/storefront/checkout', {
        method: 'POST',
        body: JSON.stringify(orderPayload),
      });

      clearCart();
      onNavigate(`/order-confirmation?orderNumber=${res.orderNumber}`);
    } catch (err: any) {
      console.error('Checkout error:', err);
      setErrorMessage(err.message || 'Failed to complete order. Please review your details and retry.');
    } finally {
      setLoading(false);
    }
  };

  const provincesList = [
    'Punjab',
    'Sindh',
    'Khyber Pakhtunkhwa',
    'Balochistan',
    'Islamabad Capital Territory',
    'Azad Jammu & Kashmir',
    'Gilgit-Baltistan',
  ];

  const popularCities = [
    'Lahore',
    'Karachi',
    'Islamabad',
    'Rawalpindi',
    'Faisalabad',
    'Multan',
    'Gujranwala',
    'Sialkot',
    'Peshawar',
    'Quetta',
    'Abbottabad',
    'Sargodha',
    'Bahawalpur',
    'Sukkur',
    'Other City',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Page Title */}
      <div className="text-left space-y-1">
        <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
          Express Checkout
        </span>
        <h1 className="font-serif text-3xl font-bold text-[#17263D]">Complete Your Order</h1>
      </div>

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left Column: Shipping & Payment (7 cols) */}
        <div className="lg:col-span-7 space-y-8 text-left">
          {/* Shipping Details */}
          <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#EEE9DF]">
              <Truck className="w-5 h-5 text-[#B99A63]" />
              <h2 className="font-serif text-lg font-bold text-[#17263D]">
                1. Delivery Address (Pakistan)
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Asim Jutt"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  Mobile Number (for Courier SMS) <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 0300 8472911"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  Email Address (for Digital Invoice)
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="e.g. asim@example.com"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  Province <span className="text-red-500">*</span>
                </label>
                <select
                  value={shippingProvince}
                  onChange={(e) => setShippingProvince(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                >
                  {provincesList.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  City <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="pakistan-cities"
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder="Type or select city"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
                <datalist id="pakistan-cities">
                  {popularCities.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  Complete Street Address (House/Plot #, Street, Area) <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="e.g. House #42-B, Street 7, Phase 5, DHA, Lahore"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold text-[#17263D] block mb-1.5">
                  Special Delivery Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="e.g. Please call before arriving or deliver between 2 PM - 6 PM"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#EEE9DF]">
              <Lock className="w-5 h-5 text-[#B99A63]" />
              <h2 className="font-serif text-lg font-bold text-[#17263D]">
                2. Select Payment Method
              </h2>
            </div>

            <div className="space-y-3">
              {/* Option 1: Cash on Delivery */}
              <label
                onClick={() => setPaymentMethod('cod')}
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                  paymentMethod === 'cod'
                    ? 'border-[#B99A63] bg-[#F8F5EF] shadow-sm'
                    : 'border-[#EEE9DF] hover:bg-[#F8F5EF]/40'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-1 accent-[#B99A63]"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-[#B99A63]" />
                    <span className="font-serif text-sm font-bold text-[#17263D]">
                      Cash on Delivery (COD)
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                      RECOMMENDED
                    </span>
                  </div>
                  <p className="text-xs text-[#736B5E]">
                    Pay cash conveniently to the courier rider upon inspecting your parcel at your doorstep.
                  </p>
                </div>
              </label>

              {/* Option 2: Online Card */}
              <label
                onClick={() => setPaymentMethod('card')}
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                  paymentMethod === 'card'
                    ? 'border-[#B99A63] bg-[#F8F5EF] shadow-sm'
                    : 'border-[#EEE9DF] hover:bg-[#F8F5EF]/40'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'card'}
                  onChange={() => setPaymentMethod('card')}
                  className="mt-1 accent-[#B99A63]"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#B99A63]" />
                    <span className="font-serif text-sm font-bold text-[#17263D]">
                      Online Card Payment (Visa / Mastercard)
                    </span>
                  </div>
                  <p className="text-xs text-[#736B5E]">
                    Secured 256-bit encrypted card checkout for local and international Pakistani bank cards.
                  </p>
                </div>
              </label>

              {/* Option 3: Bank Transfer / JazzCash */}
              <label
                onClick={() => setPaymentMethod('bank_transfer')}
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                  paymentMethod === 'bank_transfer'
                    ? 'border-[#B99A63] bg-[#F8F5EF] shadow-sm'
                    : 'border-[#EEE9DF] hover:bg-[#F8F5EF]/40'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'bank_transfer'}
                  onChange={() => setPaymentMethod('bank_transfer')}
                  className="mt-1 accent-[#B99A63]"
                />
                <div className="space-y-1 w-full">
                  <div className="flex items-center gap-2">
                    <Building className="w-4 h-4 text-[#B99A63]" />
                    <span className="font-serif text-sm font-bold text-[#17263D]">
                      Direct Bank Transfer / Meezan Bank / JazzCash
                    </span>
                  </div>
                  <p className="text-xs text-[#736B5E]">
                    Transfer funds directly to JUTT BROTHERS Official Corporate Account and send receipt via WhatsApp.
                  </p>

                  {paymentMethod === 'bank_transfer' && (
                    <div className="mt-3 p-3 bg-white rounded-lg border border-[#EEE9DF] text-[11px] space-y-1">
                      <div className="font-bold text-[#17263D]">
                        {settings?.bankDetails?.bankName || 'Meezan Bank Limited'}
                      </div>
                      <div>
                        Title:{' '}
                        <strong>
                          {settings?.bankDetails?.accountTitle || 'JUTT BROTHERS TEXTILES (PVT) LTD'}
                        </strong>
                      </div>
                      <div>
                        Account #:{' '}
                        <code className="bg-[#F8F5EF] px-1 py-0.5 rounded">
                          {settings?.bankDetails?.accountNumber || '02840105928172'}
                        </code>
                      </div>
                      <div>
                        IBAN:{' '}
                        <code className="bg-[#F8F5EF] px-1 py-0.5 rounded">
                          {settings?.bankDetails?.iban || 'PK84MEZN0002840105928172'}
                        </code>
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary & Place Order Button (5 cols) */}
        <div className="lg:col-span-5 space-y-6 text-left">
          <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-5 sticky top-28">
            <h2 className="font-serif text-lg font-bold text-[#17263D] pb-3 border-b border-[#EEE9DF]">
              Order Summary ({summary.totalQuantity} items)
            </h2>

            {/* Line items list */}
            <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
              {items.map((it) => (
                <div key={`${it.productId}-${it.colorName}`} className="flex gap-3 text-xs">
                  <img
                    src={it.imageUrl}
                    alt={it.productName}
                    className="w-14 h-16 object-cover rounded border border-[#EEE9DF] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif font-bold text-[#17263D] truncate">{it.productName}</h4>
                    <div className="text-[11px] text-[#736B5E]">
                      {it.colorName} • Qty: {it.quantity}
                    </div>
                    <div className="font-bold text-[#17263D] mt-0.5">
                      {formatPkr(it.unitPrice * it.quantity)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Cost breakdown */}
            <div className="pt-4 border-t border-[#EEE9DF] space-y-2 text-xs text-[#736B5E]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-[#17263D]">{formatPkr(summary.subtotal)}</span>
              </div>

              {summary.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span>-{formatPkr(summary.discountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Nationwide Delivery</span>
                <span className="font-semibold text-[#17263D]">
                  {summary.deliveryCharges === 0 ? (
                    <span className="text-emerald-700 font-bold">COMPLIMENTARY</span>
                  ) : (
                    formatPkr(summary.deliveryCharges)
                  )}
                </span>
              </div>

              <div className="flex justify-between text-base font-bold text-[#17263D] pt-3 border-t border-[#EEE9DF]">
                <span>Total Amount</span>
                <span className="font-serif text-xl text-[#17263D]">{formatPkr(summary.totalAmount)}</span>
              </div>
            </div>

            {/* Place Order Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full btn-gold text-xs py-3.5 flex items-center justify-center gap-2 shadow-lg uppercase tracking-wider font-bold"
            >
              <span>{loading ? 'Confirming Order...' : 'Confirm & Place Order'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-[11px] text-center text-[#736B5E] space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Zero Risk: Pay Cash upon Delivery & 7-Day Exchange</span>
              </div>
              <p>By confirming your order, you agree to JUTT BROTHERS luxury fabric purchase terms.</p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
