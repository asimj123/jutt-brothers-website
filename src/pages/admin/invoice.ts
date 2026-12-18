import type { Order, WebsiteSettings } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';
import { formatDateTime } from './adminUi';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: 'New / Placed',
  confirmed: 'Confirmed',
  processing: 'Processing',
  dispatched: 'Dispatched',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: 'Cash on Delivery',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
};

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function invoiceHtml(order: Order, s: WebsiteSettings | null) {
  const rows = order.items
    .map(
      (it) => `<tr>
        <td>${esc(it.productName)}<div class="muted">${esc(it.productSku)}${it.colorName ? ` · ${esc(it.colorName)}` : ''}</div></td>
        <td class="c">${it.quantity}</td>
        <td class="r">${esc(formatPkr(it.unitPrice))}</td>
        <td class="r">${esc(formatPkr(it.totalPrice))}</td>
      </tr>`
    )
    .join('');
  return `<section class="invoice">
    <header>
      <div>
        <div class="brand">${esc(s?.siteName || 'JUTT BROTHERS')}</div>
        <div class="muted">${esc(s?.address || '')}</div>
        <div class="muted">${[s?.phone && `Phone: ${s.phone}`, s?.whatsapp && `WhatsApp: ${s.whatsapp}`, s?.email].filter(Boolean).map(esc).join(' · ')}</div>
      </div>
      <div class="r">
        <div class="title">INVOICE</div>
        <div><strong>${esc(order.orderNumber)}</strong></div>
        <div class="muted">${esc(formatDateTime(order.createdAt))}</div>
      </div>
    </header>
    <div class="grid">
      <div><h4>Bill / Ship To</h4>
        <div><strong>${esc(order.customerName)}</strong></div>
        <div>${esc(order.customerPhone)}</div>
        ${order.customerEmail ? `<div>${esc(order.customerEmail)}</div>` : ''}
        <div>${esc(order.shippingAddress)}</div>
        <div>${esc([order.shippingCity, order.shippingProvince, order.shippingPostalCode].filter(Boolean).join(', '))}</div>
      </div>
      <div><h4>Payment</h4>
        <div>${esc(PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod)}</div>
        <div>Status: ${esc(PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus)}</div>
        <div>Order status: ${esc(ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus)}</div>
        ${order.trackingNumber ? `<div>Tracking: ${esc(order.trackingCourier || '')} ${esc(order.trackingNumber)}</div>` : ''}
      </div>
    </div>
    <table>
      <thead><tr><th>Product</th><th class="c">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <table class="totals">
      <tr><td>Subtotal</td><td class="r">${esc(formatPkr(order.subtotal))}</td></tr>
      ${order.discountAmount > 0 ? `<tr><td>Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ''}</td><td class="r">− ${esc(formatPkr(order.discountAmount))}</td></tr>` : ''}
      <tr><td>Delivery</td><td class="r">${order.deliveryCharges > 0 ? esc(formatPkr(order.deliveryCharges)) : 'Free'}</td></tr>
      <tr class="grand"><td>Total</td><td class="r">${esc(formatPkr(order.totalAmount))}</td></tr>
    </table>
    ${order.deliveryInstructions ? `<p class="muted">Delivery notes: ${esc(order.deliveryInstructions)}</p>` : ''}
    ${
      order.paymentMethod === 'bank_transfer' && s?.bankDetails?.iban
        ? `<p class="muted">Bank: ${esc(s.bankDetails.bankName)} · ${esc(s.bankDetails.accountTitle)} · IBAN ${esc(s.bankDetails.iban)}</p>`
        : ''
    }
    <footer>Thank you for shopping with ${esc(s?.siteName || 'JUTT BROTHERS')}.</footer>
  </section>`;
}

/** Opens a print-ready window with one invoice per page. */
export function printInvoices(orders: Order[], settings: WebsiteSettings | null): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return false;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice${orders.length > 1 ? 's' : ''} – ${esc(
    orders.map((o) => o.orderNumber).join(', ').slice(0, 80)
  )}</title>
  <style>
    *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#17263D;margin:0;padding:24px;font-size:13px}
    .invoice{max-width:760px;margin:0 auto 40px;page-break-after:always}
    .invoice:last-child{page-break-after:auto}
    header{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #B99A63;padding-bottom:14px;margin-bottom:16px}
    .brand{font-family:Georgia,serif;font-size:24px;font-weight:bold;letter-spacing:.12em}
    .title{font-family:Georgia,serif;font-size:22px;letter-spacing:.2em;color:#B99A63}
    .muted{color:#6b6458;font-size:12px;margin-top:2px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:16px}
    h4{margin:0 0 6px;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#B99A63}
    table{width:100%;border-collapse:collapse}
    th{background:#F8F5EF;text-align:left;padding:8px;font-size:11px;text-transform:uppercase;letter-spacing:.08em}
    td{padding:8px;border-bottom:1px solid #EEE9DF;vertical-align:top}
    .c{text-align:center}.r{text-align:right}
    .totals{width:300px;margin:14px 0 0 auto}
    .totals td{border:none;padding:4px 8px}
    .grand td{font-weight:bold;font-size:15px;border-top:2px solid #17263D;padding-top:8px}
    footer{margin-top:28px;text-align:center;color:#6b6458;font-size:12px}
    @media print{body{padding:0}}
  </style></head><body>${orders.map((o) => invoiceHtml(o, settings)).join('')}
  <script>window.onload=function(){setTimeout(function(){window.focus();window.print();},150)}<\/script>
  </body></html>`);
  win.document.close();
  return true;
}
