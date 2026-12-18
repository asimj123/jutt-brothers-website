import { Router, type Request, type Response, type NextFunction } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { getDb, nowIso, type Queryable } from '../db.ts';
import { type AuthedRequest, requireAdmin } from '../auth.ts';
import {
  getAllProducts,
  getBanners,
  getOrderByIdOrNumber,
  getProductByIdOrSlug,
  getWebsiteSettings,
  hydrateOrders,
  mapReview,
} from '../queries.ts';
import { getAuthorizedOwnerEmail } from '../ownerSecurity.ts';

type Handler = (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as AuthedRequest, res, next).catch((err: any) => {
    if (!err?.statusCode) console.error('Admin API error:', err);
    res.status(err?.statusCode || 500).json({ error: err?.message || 'Request failed' });
  });

function badRequest(message: string, statusCode = 400) {
  const err: any = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const ORDER_STATUSES = ['placed', 'confirmed', 'processing', 'dispatched', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
// New orders are COD only; older values stay valid so past orders can still be edited.
const PAYMENT_METHODS = ['cod', 'card', 'bank_transfer'];
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

const str = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max);
const ids = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))] : [];
const MEDIA_RE = /^\/api\/media\/(\d+)/;

/** Deletes uploaded images that nothing references any more (products, banners, past orders). */
async function deleteUnusedMedia(q: Queryable, urls: string[]) {
  for (const url of new Set(urls)) {
    const m = MEDIA_RE.exec(url || '');
    if (!m) continue;
    const ref = await q.get(
      `SELECT 1 AS x FROM product_images WHERE image_url = ?
       UNION ALL SELECT 1 FROM homepage_banners WHERE desktop_image_url = ? OR mobile_image_url = ?
       UNION ALL SELECT 1 FROM order_items WHERE image_url = ?
       UNION ALL SELECT 1 FROM reviews WHERE image_url = ?
       LIMIT 1`,
      [url, url, url, url, url]
    );
    if (!ref) await q.run('DELETE FROM media WHERE id = ?', [Number(m[1])]);
  }
}

/** The primary banner is always the first visible banner in the slider order. */
async function syncPrimaryBanner(q: Queryable) {
  const first =
    (await q.get<{ id: number }>('SELECT id FROM homepage_banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC LIMIT 1')) ||
    (await q.get<{ id: number }>('SELECT id FROM homepage_banners ORDER BY sort_order ASC, id ASC LIMIT 1'));
  await q.run('UPDATE homepage_banners SET is_primary = CASE WHEN id = ? THEN 1 ELSE 0 END', [first?.id ?? -1]);
}

function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70) || 'product'
  );
}

async function uniqueValue(q: Queryable, column: 'slug' | 'sku', base: string, excludeId?: number) {
  let candidate = base;
  for (let i = 2; i < 500; i++) {
    const clash = await q.get(`SELECT id FROM products WHERE ${column} = ? AND id <> ?`, [candidate, excludeId ?? 0]);
    if (!clash) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function readProductPayload(body: any) {
  const name = str(body.name, 160);
  if (!name) throw badRequest('Product title is required.');
  const price = Number(body.price);
  if (!Number.isFinite(price) || price <= 0) throw badRequest('Enter a valid price greater than 0.');
  const originalPrice = body.originalPrice === '' || body.originalPrice == null ? null : Number(body.originalPrice);
  if (originalPrice !== null && (!Number.isFinite(originalPrice) || originalPrice < 0)) throw badRequest('Enter a valid original price.');
  const rating = Math.max(0, Math.min(5, Number(body.ratingAvg ?? 5)));
  const reviewCount = Math.max(0, Math.floor(Number(body.reviewCount ?? 0)) || 0);

  const colors = (Array.isArray(body.colors) ? body.colors : [])
    .map((c: any) => ({ name: str(c.colorName, 60), hex: /^#[0-9a-f]{3,8}$/i.test(String(c.colorHex)) ? String(c.colorHex) : '#17263D' }))
    .filter((c: any) => c.name);

  const images = (Array.isArray(body.images) ? body.images : [])
    .map((img: any) => ({ url: str(img.imageUrl, 2000), isPrimary: Boolean(img.isPrimary), label: str(img.label, 60) || 'Fabric View' }))
    .filter((img: any) => img.url);
  if (images.length > 0 && !images.some((i: any) => i.isPrimary)) images[0].isPrimary = true;
  let seenPrimary = false;
  for (const img of images) {
    if (img.isPrimary && !seenPrimary) seenPrimary = true;
    else img.isPrimary = false;
  }

  const discount = originalPrice && originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : null;

  return {
    name,
    description: str(body.description, 5000),
    shortDescription: str(body.shortDescription, 400),
    sku: str(body.sku, 60),
    fabricType: str(body.fabricType, 60) || 'Premium Cotton',
    price,
    originalPrice: originalPrice && originalPrice > 0 ? originalPrice : null,
    discount,
    stock: Math.max(0, Math.floor(Number(body.stockQuantity ?? 40)) || 0),
    isActive: body.isActive === undefined ? true : Boolean(body.isActive),
    rating: Math.round(rating * 10) / 10,
    reviewCount,
    suitLength: str(body.suitLength, 80) || '4.5 Meters Unstitched',
    colors,
    images,
  };
}

async function saveProductChildren(q: Queryable, productId: number, data: ReturnType<typeof readProductPayload>) {
  await q.run('DELETE FROM product_colors WHERE product_id = ?', [productId]);
  for (const c of data.colors) {
    await q.run('INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, ?, ?, 1)', [productId, c.name, c.hex]);
  }
  await q.run('DELETE FROM product_images WHERE product_id = ?', [productId]);
  for (const [i, img] of data.images.entries()) {
    await q.run(
      'INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order, alt_text) VALUES (?, ?, ?, ?, ?, ?)',
      [productId, img.url, img.label, img.isPrimary ? 1 : 0, i, data.name]
    );
  }
}

function readBannerPayload(body: any) {
  const image = str(body.desktopImageUrl, 2000);
  if (!image) throw badRequest('Upload a banner image first.');
  const features = (Array.isArray(body.features) ? body.features : []).map((f: unknown) => str(f, 60)).filter(Boolean).slice(0, 6);
  const pos = (v: unknown, fallback: string) => (/^\d{1,3}% \d{1,3}%$/.test(String(v)) ? String(v) : fallback);
  return {
    eyebrow: str(body.eyebrow, 80),
    heading: str(body.heading, 160),
    subheading: str(body.subheading, 300),
    features: JSON.stringify(features),
    buttonText1: str(body.buttonText1, 40),
    buttonLink1: str(body.buttonLink1, 300) || '/shop',
    buttonText2: str(body.buttonText2, 40),
    buttonLink2: str(body.buttonLink2, 300),
    desktopImageUrl: image,
    mobileImageUrl: str(body.mobileImageUrl, 2000) || image,
    desktopPosition: pos(body.desktopPosition, '50% 50%'),
    mobilePosition: pos(body.mobilePosition, '70% 50%'),
    overlay: Math.max(0, Math.min(80, Number(body.overlayOpacity ?? 20) || 0)),
    isActive: body.isActive === undefined ? true : Boolean(body.isActive),
  };
}

export function createAdminRouter(io: SocketIOServer) {
  const router = Router();
  router.use(requireAdmin);

  // ------------------------------------------------------------------ Media
  router.post(
    '/media',
    wrap(async (req, res) => {
      const dataUrl = String(req.body?.dataUrl || '');
      const m = /^data:(image\/(?:jpeg|png|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!m) throw badRequest('Please upload a JPG, PNG or WebP image.');
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length === 0) throw badRequest('The image file is empty.');
      if (buf.length > MAX_IMAGE_BYTES) throw badRequest('Image is too large (max 3 MB after compression).');
      const db = await getDb();
      const id = await db.insert('INSERT INTO media (mime, data, size_bytes, created_at) VALUES (?, ?, ?, ?)', [m[1], buf, buf.length, nowIso()]);
      res.status(201).json({ url: `/api/media/${id}`, id });
    })
  );

  // ------------------------------------------------------------------ Orders
  router.get(
    '/orders',
    wrap(async (_req, res) => {
      const db = await getDb();
      const rows = await db.all('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 2000');
      res.setHeader('Cache-Control', 'no-store');
      res.json({ orders: await hydrateOrders(rows), serverTime: nowIso() });
    })
  );

  router.get(
    '/orders/:id',
    wrap(async (req, res) => {
      const order = await getOrderByIdOrNumber(Number(req.params.id));
      if (!order) throw badRequest('Order not found.', 404);
      res.json({ order });
    })
  );

  router.patch(
    '/orders/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const db = await getDb();
      const existing = await db.get('SELECT id FROM orders WHERE id = ?', [id]);
      if (!existing) throw badRequest('Order not found. It may have been deleted.', 404);
      const b = req.body || {};
      const sets: string[] = [];
      const params: unknown[] = [];
      if (b.orderStatus !== undefined) {
        if (!ORDER_STATUSES.includes(b.orderStatus)) throw badRequest('Invalid order status.');
        sets.push('order_status = ?');
        params.push(b.orderStatus);
      }
      if (b.paymentStatus !== undefined) {
        if (!PAYMENT_STATUSES.includes(b.paymentStatus)) throw badRequest('Invalid payment status.');
        sets.push('payment_status = ?');
        params.push(b.paymentStatus);
      }
      if (b.paymentMethod !== undefined) {
        if (!PAYMENT_METHODS.includes(b.paymentMethod)) throw badRequest('Invalid payment method.');
        sets.push('payment_method = ?');
        params.push(b.paymentMethod);
      }
      for (const [key, col] of [
        ['trackingCourier', 'tracking_courier'],
        ['trackingNumber', 'tracking_number'],
        ['notes', 'notes'],
      ] as const) {
        if (b[key] !== undefined) {
          sets.push(`${col} = ?`);
          params.push(str(b[key], 500) || null);
        }
      }
      if (sets.length === 0) throw badRequest('Nothing to update.');
      sets.push('updated_at = ?');
      params.push(nowIso(), id);
      await db.run(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, params);
      const order = await getOrderByIdOrNumber(id);
      io.emit('order:updated', order);
      res.json({ success: true, order });
    })
  );

  const deleteOrders = async (orderIds: number[]) => {
    if (orderIds.length === 0) throw badRequest('Select at least one order.');
    const db = await getDb();
    return db.tx(async (q) => {
      const marks = orderIds.map(() => '?').join(',');
      const imgs = await q.all<{ image_url: string }>(`SELECT image_url FROM order_items WHERE order_id IN (${marks})`, orderIds);
      await q.run(`DELETE FROM order_items WHERE order_id IN (${marks})`, orderIds);
      const r = await q.run(`DELETE FROM orders WHERE id IN (${marks})`, orderIds);
      await deleteUnusedMedia(q, imgs.map((i) => i.image_url));
      return r.changes;
    });
  };

  router.delete(
    '/orders/:id',
    wrap(async (req, res) => {
      const deleted = await deleteOrders([Number(req.params.id)]);
      if (deleted === 0) throw badRequest('Order not found. It may already have been deleted.', 404);
      res.json({ success: true, deleted });
    })
  );

  router.post(
    '/orders/bulk-delete',
    wrap(async (req, res) => {
      const deleted = await deleteOrders(ids(req.body?.ids));
      res.json({ success: true, deleted });
    })
  );

  // ------------------------------------------------------------------ Products
  router.get(
    '/products',
    wrap(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ products: await getAllProducts({ includeInactive: true, sortBy: 'display' }) });
    })
  );

  router.post(
    '/products',
    wrap(async (req, res) => {
      const data = readProductPayload(req.body || {});
      const db = await getDb();
      const id = await db.tx(async (q) => {
        const slug = await uniqueValue(q, 'slug', slugify(data.name));
        const sku = await uniqueValue(q, 'sku', data.sku || `JB-${Date.now().toString(36).toUpperCase()}`);
        const top = await q.get<{ m: number | null }>('SELECT MIN(sort_order) AS m FROM products');
        const now = nowIso();
        const newId = await q.insert(
          `INSERT INTO products (name, slug, sku, fabric_type, description, short_description, price, original_price,
            discount_percent, suit_length, stock_quantity, is_active, rating_avg, review_count, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.name, slug, sku, data.fabricType, data.description, data.shortDescription, data.price, data.originalPrice,
            data.discount, data.suitLength, data.stock, data.isActive ? 1 : 0, data.rating, data.reviewCount,
            Number(top?.m ?? 1) - 1, now, now,
          ]
        );
        await saveProductChildren(q, newId, data);
        return newId;
      });
      res.status(201).json({ success: true, product: await getProductByIdOrSlug(id) });
    })
  );

  router.patch(
    '/products/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const data = readProductPayload(req.body || {});
      const db = await getDb();
      await db.tx(async (q) => {
        const existing = await q.get('SELECT id, sku FROM products WHERE id = ?', [id]);
        if (!existing) throw badRequest('Product not found. It may have been deleted.', 404);
        const oldImages = await q.all<{ image_url: string }>('SELECT image_url FROM product_images WHERE product_id = ?', [id]);
        const sku = data.sku ? await uniqueValue(q, 'sku', data.sku, id) : existing.sku;
        await q.run(
          `UPDATE products SET name = ?, sku = ?, fabric_type = ?, description = ?, short_description = ?, price = ?,
             original_price = ?, discount_percent = ?, suit_length = ?, stock_quantity = ?, is_active = ?,
             rating_avg = ?, review_count = ?, updated_at = ?
           WHERE id = ?`,
          [
            data.name, sku, data.fabricType, data.description, data.shortDescription, data.price, data.originalPrice,
            data.discount, data.suitLength, data.stock, data.isActive ? 1 : 0, data.rating, data.reviewCount, nowIso(), id,
          ]
        );
        await saveProductChildren(q, id, data);
        await deleteUnusedMedia(q, oldImages.map((i) => i.image_url));
      });
      res.json({ success: true, product: await getProductByIdOrSlug(id) });
    })
  );

  router.delete(
    '/products/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const db = await getDb();
      await db.tx(async (q) => {
        const imgs = await q.all<{ image_url: string }>('SELECT image_url FROM product_images WHERE product_id = ?', [id]);
        await q.run('DELETE FROM product_images WHERE product_id = ?', [id]);
        await q.run('DELETE FROM product_colors WHERE product_id = ?', [id]);
        await q.run('DELETE FROM inventory_logs WHERE product_id = ?', [id]);
        await q.run('UPDATE reviews SET product_id = NULL WHERE product_id = ?', [id]);
        const r = await q.run('DELETE FROM products WHERE id = ?', [id]);
        if (r.changes === 0) throw badRequest('Product not found. It may already have been deleted.', 404);
        await deleteUnusedMedia(q, imgs.map((i) => i.image_url));
      });
      res.json({ success: true });
    })
  );

  router.post(
    '/products/reorder',
    wrap(async (req, res) => {
      const order = ids(req.body?.ids);
      const db = await getDb();
      await db.tx(async (q) => {
        for (const [i, id] of order.entries()) await q.run('UPDATE products SET sort_order = ? WHERE id = ?', [i, id]);
      });
      res.json({ success: true });
    })
  );

  // ------------------------------------------------------------------ Hero banners
  router.get(
    '/banners',
    wrap(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ banners: await getBanners(false) });
    })
  );

  router.post(
    '/banners',
    wrap(async (req, res) => {
      const b = readBannerPayload(req.body || {});
      const db = await getDb();
      await db.tx(async (q) => {
        const count = await q.get<{ c: number }>('SELECT COUNT(*) AS c FROM homepage_banners');
        const max = await q.get<{ m: number | null }>('SELECT MAX(sort_order) AS m FROM homepage_banners');
        await q.insert(
          `INSERT INTO homepage_banners (eyebrow, heading, subheading, features_json, button_text_1, button_link_1,
            button_text_2, button_link_2, desktop_image_url, mobile_image_url, desktop_position, mobile_position,
            overlay_opacity, is_primary, sort_order, is_active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            b.eyebrow, b.heading, b.subheading, b.features, b.buttonText1, b.buttonLink1, b.buttonText2, b.buttonLink2,
            b.desktopImageUrl, b.mobileImageUrl, b.desktopPosition, b.mobilePosition, b.overlay,
            Number(count?.c) === 0 ? 1 : 0, Number(max?.m ?? -1) + 1, b.isActive ? 1 : 0, nowIso(),
          ]
        );
        await syncPrimaryBanner(q);
      });
      res.status(201).json({ success: true, banners: await getBanners(false) });
    })
  );

  router.patch(
    '/banners/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const b = readBannerPayload(req.body || {});
      const db = await getDb();
      await db.tx(async (q) => {
        const old = await q.get('SELECT desktop_image_url, mobile_image_url FROM homepage_banners WHERE id = ?', [id]);
        if (!old) throw badRequest('Banner not found. It may have been deleted.', 404);
        await q.run(
          `UPDATE homepage_banners SET eyebrow = ?, heading = ?, subheading = ?, features_json = ?, button_text_1 = ?,
             button_link_1 = ?, button_text_2 = ?, button_link_2 = ?, desktop_image_url = ?, mobile_image_url = ?,
             desktop_position = ?, mobile_position = ?, overlay_opacity = ?, is_active = ?
           WHERE id = ?`,
          [
            b.eyebrow, b.heading, b.subheading, b.features, b.buttonText1, b.buttonLink1, b.buttonText2, b.buttonLink2,
            b.desktopImageUrl, b.mobileImageUrl, b.desktopPosition, b.mobilePosition, b.overlay, b.isActive ? 1 : 0, id,
          ]
        );
        await deleteUnusedMedia(q, [old.desktop_image_url, old.mobile_image_url]);
        await syncPrimaryBanner(q);
      });
      res.json({ success: true, banners: await getBanners(false) });
    })
  );

  router.post(
    '/banners/:id/primary',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const db = await getDb();
      await db.tx(async (q) => {
        const exists = await q.get('SELECT id FROM homepage_banners WHERE id = ?', [id]);
        if (!exists) throw badRequest('Banner not found.', 404);
        // Primary = shown first: move it to position 1 and make sure it is visible.
        const rest = await q.all<{ id: number }>('SELECT id FROM homepage_banners WHERE id <> ? ORDER BY sort_order ASC, id ASC', [id]);
        await q.run('UPDATE homepage_banners SET sort_order = 0, is_active = 1 WHERE id = ?', [id]);
        for (const [i, r] of rest.entries()) await q.run('UPDATE homepage_banners SET sort_order = ? WHERE id = ?', [i + 1, r.id]);
        await syncPrimaryBanner(q);
      });
      res.json({ success: true, banners: await getBanners(false) });
    })
  );

  router.post(
    '/banners/reorder',
    wrap(async (req, res) => {
      const order = ids(req.body?.ids);
      const db = await getDb();
      await db.tx(async (q) => {
        for (const [i, id] of order.entries()) await q.run('UPDATE homepage_banners SET sort_order = ? WHERE id = ?', [i, id]);
        await syncPrimaryBanner(q);
      });
      res.json({ success: true, banners: await getBanners(false) });
    })
  );

  router.delete(
    '/banners/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const db = await getDb();
      await db.tx(async (q) => {
        const old = await q.get('SELECT desktop_image_url, mobile_image_url, is_primary FROM homepage_banners WHERE id = ?', [id]);
        if (!old) throw badRequest('Banner not found. It may already have been deleted.', 404);
        await q.run('DELETE FROM homepage_banners WHERE id = ?', [id]);
        await syncPrimaryBanner(q);
        await deleteUnusedMedia(q, [old.desktop_image_url, old.mobile_image_url]);
      });
      res.json({ success: true, banners: await getBanners(false) });
    })
  );

  // ------------------------------------------------------------------ Store settings
  router.get(
    '/settings',
    wrap(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ settings: await getWebsiteSettings(), adminEmail: await getAuthorizedOwnerEmail() });
    })
  );

  router.patch(
    '/settings',
    wrap(async (req, res) => {
      const b = req.body || {};
      const current = await getWebsiteSettings();
      const email = str(b.email ?? current.email, 160);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid store email address.');
      const money = (v: unknown, fallback: number) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? n : fallback;
      };
      const bank = { ...current.bankDetails, ...(typeof b.bankDetails === 'object' && b.bankDetails ? b.bankDetails : {}) };
      const cleanBank = Object.fromEntries(Object.entries(bank).map(([k, v]) => [k, str(v, 120)]));
      const social = { ...current.socialLinks, ...(typeof b.socialLinks === 'object' && b.socialLinks ? b.socialLinks : {}) };
      const cleanSocial = Object.fromEntries(Object.entries(social).map(([k, v]) => [k, str(v, 300)]));

      const db = await getDb();
      await db.run(
        `UPDATE website_settings SET site_name = ?, tagline = ?, phone = ?, whatsapp = ?, customer_service = ?, email = ?,
           address = ?, business_hours = ?, announcement_text = ?, announcement_enabled = ?, free_delivery_threshold = ?,
           flat_delivery_charge = ?, bank_details_json = ?, social_links_json = ?, return_policy = ?, shipping_policy = ?,
           updated_at = ?
         WHERE id = 1`,
        [
          str(b.siteName ?? current.siteName, 80) || 'JUTT BROTHERS',
          str(b.tagline ?? current.tagline, 200),
          str(b.phone ?? current.phone, 40),
          str(b.whatsapp ?? current.whatsapp, 40),
          str(b.customerService ?? current.customerService, 40),
          email,
          str(b.address ?? current.address, 400),
          str(b.businessHours ?? current.businessHours, 120),
          str(b.announcementText ?? current.announcementText, 250),
          (b.announcementEnabled ?? current.announcementEnabled) ? 1 : 0,
          money(b.freeDeliveryThreshold, current.freeDeliveryThreshold),
          money(b.flatDeliveryCharge, current.flatDeliveryCharge),
          JSON.stringify(cleanBank),
          JSON.stringify(cleanSocial),
          str(b.returnPolicy ?? current.returnPolicy, 3000),
          str(b.shippingPolicy ?? current.shippingPolicy, 3000),
          nowIso(),
        ]
      );
      res.json({ success: true, settings: await getWebsiteSettings() });
    })
  );

  // ------------------------------------------------------------------ Customer reviews
  const reviewRows = async () => {
    const db = await getDb();
    const rows = await db.all(
      `SELECT r.*, p.name AS product_name FROM reviews r LEFT JOIN products p ON p.id = r.product_id
       ORDER BY r.created_at DESC, r.id DESC`
    );
    return rows.map(mapReview);
  };

  const readReview = (b: any) => {
    const userName = str(b.userName, 80);
    const reviewText = str(b.reviewText, 2000);
    if (!userName) throw badRequest('Customer name is required.');
    if (!reviewText) throw badRequest('Review text is required.');
    const status = ['approved', 'pending', 'rejected'].includes(b.status) ? b.status : 'approved';
    return {
      productId: b.productId ? Number(b.productId) : null,
      userName,
      userCity: str(b.userCity, 60),
      rating: Math.max(1, Math.min(5, Math.round(Number(b.rating) || 5))),
      reviewText,
      status,
      // Only approved reviews can be shown on the homepage.
      isFeatured: status === 'approved' && Boolean(b.isFeatured) ? 1 : 0,
      imageUrl: str(b.imageUrl, 2000),
    };
  };

  router.get(
    '/reviews',
    wrap(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ reviews: await reviewRows() });
    })
  );

  router.post(
    '/reviews',
    wrap(async (req, res) => {
      const r = readReview(req.body || {});
      const db = await getDb();
      await db.insert(
        `INSERT INTO reviews (product_id, user_name, user_city, rating, review_text, status, is_featured, image_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [r.productId, r.userName, r.userCity, r.rating, r.reviewText, r.status, r.isFeatured, r.imageUrl, nowIso()]
      );
      res.status(201).json({ success: true, reviews: await reviewRows() });
    })
  );

  router.patch(
    '/reviews/:id',
    wrap(async (req, res) => {
      const r = readReview(req.body || {});
      const id = Number(req.params.id);
      const db = await getDb();
      const before = await db.get<{ image_url: string }>('SELECT image_url FROM reviews WHERE id = ?', [id]);
      if (!before) throw badRequest('Review not found. It may have been deleted.', 404);
      await db.run(
        `UPDATE reviews SET product_id = ?, user_name = ?, user_city = ?, rating = ?, review_text = ?, status = ?, is_featured = ?, image_url = ?
         WHERE id = ?`,
        [r.productId, r.userName, r.userCity, r.rating, r.reviewText, r.status, r.isFeatured, r.imageUrl, id]
      );
      if (before.image_url && before.image_url !== r.imageUrl) await deleteUnusedMedia(db, [before.image_url]);
      res.json({ success: true, reviews: await reviewRows() });
    })
  );

  router.delete(
    '/reviews/:id',
    wrap(async (req, res) => {
      const db = await getDb();
      const id = Number(req.params.id);
      const before = await db.get<{ image_url: string }>('SELECT image_url FROM reviews WHERE id = ?', [id]);
      const result = await db.run('DELETE FROM reviews WHERE id = ?', [id]);
      if (result.changes === 0) throw badRequest('Review not found. It may already have been deleted.', 404);
      if (before?.image_url) await deleteUnusedMedia(db, [before.image_url]);
      res.json({ success: true, reviews: await reviewRows() });
    })
  );

  return router;
}
