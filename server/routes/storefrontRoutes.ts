import { Router, type Request, type Response, type NextFunction } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { getDb, nowIso } from '../db.ts';
import { type AuthedRequest, optionalAuth } from '../auth.ts';
import {
  countProducts,
  getAllProducts,
  getBanners,
  getHomepageReviews,
  getOrderByIdOrNumber,
  getProductByIdOrSlug,
  getWebsiteSettings,
  mapReview,
} from '../queries.ts';
import type { Order } from '../../src/types/fabric.ts';

type Handler = (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>;
const wrap = (fn: Handler, fallbackMessage: string, status = 500) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as AuthedRequest, res, next).catch((err: any) => {
    console.error(fallbackMessage, err);
    res.status(err?.statusCode || status).json({ error: err?.statusCode ? err.message : fallbackMessage });
  });

function userError(message: string) {
  const err: any = new Error(message);
  err.statusCode = 400;
  return err;
}

export const HOMEPAGE_PRODUCT_LIMIT = 10;

export function createStorefrontRouter(io: SocketIOServer) {
  const router = Router();

  // Everything the homepage needs in one request.
  router.get(
    '/bootstrap',
    wrap(async (_req, res) => {
      const [banners, settings, homeProducts, totalProducts, reviews] = await Promise.all([
        getBanners(true),
        getWebsiteSettings(),
        getAllProducts({ sortBy: 'display', limit: HOMEPAGE_PRODUCT_LIMIT }),
        countProducts(),
        getHomepageReviews(12),
      ]);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ banners, settings, homeProducts, totalProducts, reviews });
    }, 'Failed to load storefront data')
  );

  router.get(
    '/products',
    wrap(async (req, res) => {
      const qs = req.query;
      const num = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));
      const filters = {
        fabricType: qs.fabricType ? String(qs.fabricType) : undefined,
        season: qs.season ? String(qs.season) : undefined,
        occasion: qs.occasion ? String(qs.occasion) : undefined,
        search: qs.search ? String(qs.search) : undefined,
        isNewArrival: qs.isNewArrival === 'true' || undefined,
        isBestseller: qs.isBestseller === 'true' || undefined,
        isFeatured: qs.isFeatured === 'true' || undefined,
        minPrice: num(qs.minPrice),
        maxPrice: num(qs.maxPrice),
      };
      const page = Math.max(1, Number(qs.page) || 1);
      const limit = Math.max(1, Math.min(60, Number(qs.limit) || 16));
      const [total, products] = await Promise.all([
        countProducts(filters),
        getAllProducts({ ...filters, sortBy: qs.sortBy ? String(qs.sortBy) : 'display', limit, offset: (page - 1) * limit }),
      ]);
      res.json({ products, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    }, 'Failed to fetch products')
  );

  router.get(
    '/products/:idOrSlug',
    wrap(async (req, res) => {
      const product = await getProductByIdOrSlug(req.params.idOrSlug);
      if (!product || !product.isActive) return res.status(404).json({ error: 'Product not found' });
      const db = await getDb();
      const [related, reviewRows] = await Promise.all([
        getAllProducts({ fabricType: product.fabricType, limit: 5 }),
        db.all(
          `SELECT * FROM reviews WHERE product_id = ? AND status = 'approved' ORDER BY created_at DESC, id DESC LIMIT 15`,
          [product.id]
        ),
      ]);
      let relatedProducts = related.filter((p) => p.id !== product.id);
      if (relatedProducts.length < 4) {
        const more = await getAllProducts({ sortBy: 'display', limit: 8 });
        for (const p of more) {
          if (relatedProducts.length >= 4) break;
          if (p.id !== product.id && !relatedProducts.some((r) => r.id === p.id)) relatedProducts.push(p);
        }
      }
      res.json({
        product,
        relatedProducts: relatedProducts.slice(0, 4),
        reviews: reviewRows.map((r) => mapReview({ ...r, product_name: product.name })),
      });
    }, 'Failed to fetch product details')
  );

  router.post(
    '/coupons/validate',
    wrap(async (req, res) => {
      const { code, subtotal } = req.body || {};
      if (!code || typeof code !== 'string') return res.status(400).json({ error: 'Please enter a coupon code' });
      const db = await getDb();
      const coupon = await db.get('SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1', [code.trim().toUpperCase()]);
      if (!coupon) return res.status(404).json({ error: 'Invalid or expired coupon code' });
      if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'This coupon code has expired' });
      }
      if (Number(coupon.used_count) >= Number(coupon.usage_limit)) {
        return res.status(400).json({ error: 'Coupon code usage limit has been reached' });
      }
      const orderSubtotal = Number(subtotal || 0);
      if (orderSubtotal < Number(coupon.min_order_amount)) {
        return res.status(400).json({
          error: `Minimum order amount of Rs. ${Number(coupon.min_order_amount).toLocaleString()} required for this coupon`,
        });
      }
      res.json({
        valid: true,
        code: coupon.code,
        discountType: coupon.discount_type,
        discountValue: Number(coupon.discount_value),
        discountAmount: couponDiscount(coupon, orderSubtotal),
      });
    }, 'Failed to validate coupon')
  );

  // Place an order. Everything happens in one transaction so a failed order never half-saves.
  router.post(
    '/checkout',
    optionalAuth,
    wrap(async (req, res) => {
      const {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        shippingCity,
        shippingProvince,
        shippingPostalCode = '',
        deliveryInstructions = '',
        paymentMethod = 'cod',
        couponCode,
        items,
      } = req.body || {};

      if (!customerName || !customerPhone || !shippingAddress || !shippingCity || !shippingProvince) {
        throw userError('Please complete all required shipping fields (Name, Phone, Address, City, Province)');
      }
      if (!Array.isArray(items) || items.length === 0) throw userError('Shopping cart is empty');
      const method = 'cod'; // Cash on Delivery is the only payment method.

      const settings = await getWebsiteSettings();
      const db = await getDb();

      const orderId = await db.tx(async (q) => {
        let subtotal = 0;
        const lines: any[] = [];
        for (const item of items) {
          const product = await q.get('SELECT * FROM products WHERE id = ? AND is_active = 1', [Number(item.productId)]);
          if (!product) throw userError(`A product in your cart is no longer available. Please remove it and try again.`);
          const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
          if (Number(product.stock_quantity) < qty) {
            throw userError(`Only ${product.stock_quantity} piece(s) of "${product.name}" remain in stock`);
          }
          const img = await q.get<{ image_url: string }>(
            'SELECT image_url FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC LIMIT 1',
            [product.id]
          );
          const unitPrice = Number(product.price);
          subtotal += unitPrice * qty;
          lines.push({
            productId: Number(product.id),
            name: product.name,
            sku: product.sku,
            fabric: product.fabric_type,
            colorName: String(item.colorName || 'Natural').slice(0, 80),
            colorHex: String(item.colorHex || '#17263D').slice(0, 20),
            qty,
            unitPrice,
            suitLength: product.suit_length || '',
            imageUrl: img?.image_url || '',
          });
        }

        let discount = 0;
        let appliedCoupon: string | null = null;
        if (couponCode && typeof couponCode === 'string') {
          const coupon = await q.get('SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1', [couponCode.trim().toUpperCase()]);
          const valid =
            coupon &&
            (!coupon.expires_at || new Date(coupon.expires_at).getTime() >= Date.now()) &&
            Number(coupon.used_count) < Number(coupon.usage_limit) &&
            subtotal >= Number(coupon.min_order_amount);
          if (valid) {
            discount = couponDiscount(coupon, subtotal);
            appliedCoupon = coupon.code;
            await q.run('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [coupon.id]);
          }
        }

        const delivery = subtotal >= settings.freeDeliveryThreshold ? 0 : settings.flatDeliveryCharge;
        const total = Math.max(0, subtotal - discount + delivery);
        const now = nowIso();
        const tempNumber = `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

        const id = await q.insert(
          `INSERT INTO orders (
            order_number, user_id, customer_name, customer_email, customer_phone,
            shipping_address, shipping_city, shipping_province, shipping_postal_code, delivery_instructions,
            subtotal, delivery_charges, discount_amount, total_amount, payment_method, payment_status,
            order_status, coupon_code, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'placed', ?, ?, ?)`,
          [
            tempNumber,
            req.authUser?.id ?? null,
            String(customerName).trim().slice(0, 120),
            String(customerEmail || '').trim().slice(0, 160),
            String(customerPhone).trim().slice(0, 40),
            String(shippingAddress).trim().slice(0, 500),
            String(shippingCity).trim().slice(0, 80),
            String(shippingProvince).trim().slice(0, 80),
            String(shippingPostalCode || '').trim().slice(0, 20),
            String(deliveryInstructions || '').trim().slice(0, 500),
            subtotal,
            delivery,
            discount,
            total,
            method,
            appliedCoupon,
            now,
            now,
          ]
        );
        // Order numbers are derived from the database id, so they can never collide.
        await q.run('UPDATE orders SET order_number = ? WHERE id = ?', [`JB-${new Date().getFullYear()}-${10000 + id}`, id]);

        for (const l of lines) {
          await q.run(
            `INSERT INTO order_items (
              order_id, product_id, product_name, product_sku, fabric_type, color_name, color_hex,
              quantity, unit_price, total_price, suit_length, image_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, l.productId, l.name, l.sku, l.fabric, l.colorName, l.colorHex, l.qty, l.unitPrice, l.unitPrice * l.qty, l.suitLength, l.imageUrl]
          );
          await q.run(
            `UPDATE products SET stock_quantity = CASE WHEN stock_quantity > ? THEN stock_quantity - ? ELSE 0 END, updated_at = ? WHERE id = ?`,
            [l.qty, l.qty, now, l.productId]
          );
        }
        return id;
      });

      const order = (await getOrderByIdOrNumber(orderId))!;
      io.emit('order:created', order);
      res.status(201).json({ success: true, order, orderNumber: order.orderNumber });
    }, 'Checkout failed', 400)
  );

  router.get(
    '/orders/track/:lookup',
    wrap(async (req, res) => {
      const lookup = String(req.params.lookup || '').trim();
      if (!lookup) return res.status(400).json({ error: 'Enter an order number, phone number, or email.' });
      const db = await getDb();
      let order: Order | null = null;
      if (lookup.toUpperCase().startsWith('JB-')) {
        order = await getOrderByIdOrNumber(lookup.toUpperCase());
      } else if (lookup.includes('@')) {
        const row = await db.get<{ id: number }>('SELECT id FROM orders WHERE LOWER(customer_email) = ? ORDER BY id DESC LIMIT 1', [lookup.toLowerCase()]);
        order = row ? await getOrderByIdOrNumber(Number(row.id)) : null;
      } else {
        const digits = lookup.replace(/[^0-9]/g, '');
        if (digits.length >= 7) {
          const tail = digits.slice(-9);
          const rows = await db.all<{ id: number; customer_phone: string }>(
            'SELECT id, customer_phone FROM orders ORDER BY id DESC LIMIT 500'
          );
          const match = rows.find((r) => String(r.customer_phone || '').replace(/[^0-9]/g, '').endsWith(tail));
          order = match ? await getOrderByIdOrNumber(Number(match.id)) : null;
        }
      }
      if (!order) return res.status(404).json({ error: 'No order found for this order number, phone number, or email.' });
      res.json({ order });
    }, 'Failed to look up order')
  );

  // Customer review submission — held for admin approval so only genuine reviews are shown.
  router.post(
    '/reviews',
    wrap(async (req, res) => {
      const { productId, userName, userCity, userEmail, rating, reviewText, imageDataUrl } = req.body || {};
      if (!userName || !rating || !reviewText) throw userError('Please provide your name, rating, and review comments.');
      // Optional customer photo, sent with the review (stored only if the review itself is saved).
      let photo: { mime: string; buf: Buffer } | null = null;
      if (imageDataUrl) {
        const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(imageDataUrl));
        if (!m) throw userError('Please attach a JPG, PNG or WebP photo.');
        const buf = Buffer.from(m[2], 'base64');
        if (buf.length === 0 || buf.length > 2.5 * 1024 * 1024) throw userError('The photo is too large. Please choose a smaller one.');
        photo = { mime: m[1], buf };
      }
      const db = await getDb();
      let id = 0;
      await db.tx(async (q) => {
        let imageUrl = '';
        if (photo) {
          const mediaId = await q.insert('INSERT INTO media (mime, data, size_bytes, created_at) VALUES (?, ?, ?, ?)', [
            photo.mime, photo.buf, photo.buf.length, nowIso(),
          ]);
          imageUrl = `/api/media/${mediaId}`;
        }
        id = await q.insert(
        `INSERT INTO reviews (product_id, user_name, user_city, user_email, rating, review_text, image_url, status, is_featured, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`,
        [
          productId ? Number(productId) : null,
          String(userName).trim().slice(0, 80),
          String(userCity || '').trim().slice(0, 60),
          String(userEmail || '').trim().slice(0, 160),
          Math.max(1, Math.min(5, Math.round(Number(rating)))),
          String(reviewText).trim().slice(0, 2000),
          imageUrl,
          nowIso(),
        ]
        );
      });
      res.status(201).json({
        success: true,
        reviewId: id,
        message: 'Thank you! Your review has been received and will appear once approved.',
      });
    }, 'Failed to submit review', 400)
  );

  router.post('/newsletter', (req, res) => {
    const { email } = req.body || {};
    if (!email || !String(email).includes('@')) return res.status(400).json({ error: 'Please enter a valid email address.' });
    res.json({ success: true, message: 'Thank you for subscribing.' });
  });

  return router;
}

function couponDiscount(coupon: any, subtotal: number) {
  if (coupon.discount_type === 'percentage') {
    let d = Math.round((subtotal * Number(coupon.discount_value)) / 100);
    if (coupon.max_discount && d > Number(coupon.max_discount)) d = Number(coupon.max_discount);
    return d;
  }
  return Math.min(Number(coupon.discount_value), subtotal);
}
