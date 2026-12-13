import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { db, withTransaction } from '../db.ts';
import { type AuthedRequest, optionalAuth } from '../auth.ts';
import {
  getAllProducts,
  getAllCategories,
  getAllCollections,
  getHomepageBanners,
  getWebsiteSettings,
  getProductByIdOrSlug,
  getOrderByIdOrNumber,
  getApprovedReviews,
} from '../queries.ts';

export function createStorefrontRouter(io: SocketIOServer) {
  const router = Router();

  // Storefront Bootstrap: loads all core data needed for initial page render
  router.get('/bootstrap', (_req, res) => {
    try {
      const categories = getAllCategories();
      const collections = getAllCollections();
      const banners = getHomepageBanners();
      const settings = getWebsiteSettings();
      const featuredProducts = getAllProducts({ isFeatured: true, limit: 8 });
      const newArrivals = getAllProducts({ isNewArrival: true, limit: 8 });
      const bestSellers = getAllProducts({ isBestseller: true, limit: 8 });
      const reviews = getApprovedReviews(12);

      res.json({
        categories,
        collections,
        banners,
        settings,
        featuredProducts,
        newArrivals,
        bestSellers,
        reviews,
      });
    } catch (err: any) {
      console.error('Storefront bootstrap error:', err);
      res.status(500).json({ error: 'Failed to load storefront data' });
    }
  });

  // Product listing with comprehensive filtering & sorting
  router.get('/products', (req, res) => {
    try {
      const categorySlug = req.query.category ? String(req.query.category) : undefined;
      const collectionSlug = req.query.collection ? String(req.query.collection) : undefined;
      const fabricType = req.query.fabricType ? String(req.query.fabricType) : undefined;
      const season = req.query.season ? String(req.query.season) : undefined;
      const occasion = req.query.occasion ? String(req.query.occasion) : undefined;
      const search = req.query.search ? String(req.query.search) : undefined;
      const isNewArrival = req.query.isNewArrival === 'true';
      const isBestseller = req.query.isBestseller === 'true';
      const isFeatured = req.query.isFeatured === 'true';
      const minPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined;
      const maxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined;
      const sortBy = req.query.sortBy ? String(req.query.sortBy) : 'newest';

      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.max(1, Math.min(60, Number(req.query.limit) || 16));
      const offset = (page - 1) * limit;

      // Total count query
      const allMatching = getAllProducts({
        categorySlug,
        collectionSlug,
        fabricType,
        season,
        occasion,
        search,
        isNewArrival: isNewArrival || undefined,
        isBestseller: isBestseller || undefined,
        isFeatured: isFeatured || undefined,
        minPrice,
        maxPrice,
      });

      const total = allMatching.length;
      const totalPages = Math.ceil(total / limit) || 1;

      const products = getAllProducts({
        categorySlug,
        collectionSlug,
        fabricType,
        season,
        occasion,
        search,
        isNewArrival: isNewArrival || undefined,
        isBestseller: isBestseller || undefined,
        isFeatured: isFeatured || undefined,
        minPrice,
        maxPrice,
        sortBy,
        limit,
        offset,
      });

      res.json({
        products,
        total,
        page,
        limit,
        totalPages,
      });
    } catch (err: any) {
      console.error('Products listing error:', err);
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  });

  // Single Product Detail with related products
  router.get('/products/:idOrSlug', (req, res) => {
    try {
      const product = getProductByIdOrSlug(req.params.idOrSlug);
      if (!product) {
        return res.status(404).json({ error: 'Fabric product not found' });
      }

      // Fetch related products (same category or fabric type, excluding current)
      const related = getAllProducts({
        categoryId: product.categoryId,
        limit: 5,
      }).filter((p) => p.id !== product.id).slice(0, 4);

      // Fetch product reviews
      const reviews = db
        .prepare(`SELECT * FROM reviews WHERE product_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 15`)
        .all(product.id) as any[];

      res.json({
        product,
        relatedProducts: related,
        reviews: reviews.map((r) => ({
          id: r.id,
          productId: r.product_id,
          productName: product.name,
          userName: r.user_name,
          userCity: r.user_city,
          userEmail: r.user_email,
          rating: r.rating,
          reviewText: r.review_text,
          status: r.status,
          isFeatured: Boolean(r.is_featured),
          createdAt: r.created_at,
        })),
      });
    } catch (err: any) {
      console.error('Product detail error:', err);
      res.status(500).json({ error: 'Failed to fetch product details' });
    }
  });

  // Validate coupon code
  router.post('/coupons/validate', (req, res) => {
    try {
      const { code, subtotal } = req.body || {};
      if (!code || typeof code !== 'string') {
        return res.status(400).json({ error: 'Please enter a coupon code' });
      }

      const cleanCode = code.trim().toUpperCase();
      const coupon = db
        .prepare(`SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1`)
        .get(cleanCode) as any;

      if (!coupon) {
        return res.status(404).json({ error: 'Invalid or expired coupon code' });
      }

      if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
        return res.status(400).json({ error: 'This coupon code has expired' });
      }

      if (coupon.used_count >= coupon.usage_limit) {
        return res.status(400).json({ error: 'Coupon code usage limit has been reached' });
      }

      const orderSubtotal = Number(subtotal || 0);
      if (orderSubtotal < coupon.min_order_amount) {
        return res.status(400).json({
          error: `Minimum order amount of Rs. ${coupon.min_order_amount.toLocaleString()} required for this coupon`,
        });
      }

      let discountAmount = 0;
      if (coupon.discount_type === 'percentage') {
        discountAmount = Math.round((orderSubtotal * coupon.discount_value) / 100);
        if (coupon.max_discount && discountAmount > coupon.max_discount) {
          discountAmount = coupon.max_discount;
        }
      } else {
        discountAmount = Math.min(coupon.discount_value, orderSubtotal);
      }

      res.json({
        valid: true,
        code: coupon.code,
        discountType: coupon.discount_type,
        discountValue: coupon.discount_value,
        discountAmount,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to validate coupon' });
    }
  });

  // Checkout and Order Placement
  router.post('/checkout', optionalAuth, (req: AuthedRequest, res) => {
    try {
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
        return res.status(400).json({
          error: 'Please complete all required shipping fields (Name, Phone, Address, City, Province)',
        });
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Shopping cart is empty' });
      }

      const settings = getWebsiteSettings();

      const createdOrderId = withTransaction(() => {
        let calculatedSubtotal = 0;
        const resolvedItems: Array<{
          productId: number;
          productName: string;
          productSku: string;
          fabricType: string;
          colorName: string;
          colorHex: string;
          quantity: number;
          unitPrice: number;
          totalPrice: number;
          suitLength: string;
          imageUrl: string;
        }> = [];

        for (const item of items) {
          const product = db
            .prepare(`SELECT * FROM products WHERE id = ? AND is_active = 1`)
            .get(Number(item.productId)) as any;

          if (!product) {
            throw new Error(`Fabric product #${item.productId} is no longer available`);
          }

          const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
          if (product.stock_quantity < qty) {
            throw new Error(`Only ${product.stock_quantity} suit(s) of "${product.name}" remain in stock`);
          }

          // Find product primary image
          const primaryImg = db
            .prepare(`SELECT image_url FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC LIMIT 1`)
            .get(product.id) as { image_url: string } | undefined;

          const unitPrice = Number(product.price);
          const totalPrice = unitPrice * qty;
          calculatedSubtotal += totalPrice;

          resolvedItems.push({
            productId: product.id,
            productName: product.name,
            productSku: product.sku,
            fabricType: product.fabric_type,
            colorName: String(item.colorName || 'Natural'),
            colorHex: String(item.colorHex || '#17263D'),
            quantity: qty,
            unitPrice,
            totalPrice,
            suitLength: product.suit_length || '4.5 Meters Unstitched',
            imageUrl: primaryImg?.image_url || '',
          });
        }

        // Coupon calculation
        let discountAmount = 0;
        let appliedCouponCode: string | null = null;
        if (couponCode && typeof couponCode === 'string') {
          const cleanCode = couponCode.trim().toUpperCase();
          const coupon = db
            .prepare(`SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1`)
            .get(cleanCode) as any;

          if (coupon && (!coupon.expires_at || new Date(coupon.expires_at).getTime() >= Date.now())) {
            if (calculatedSubtotal >= coupon.min_order_amount) {
              if (coupon.discount_type === 'percentage') {
                discountAmount = Math.round((calculatedSubtotal * coupon.discount_value) / 100);
                if (coupon.max_discount && discountAmount > coupon.max_discount) {
                  discountAmount = coupon.max_discount;
                }
              } else {
                discountAmount = Math.min(coupon.discount_value, calculatedSubtotal);
              }
              appliedCouponCode = coupon.code;
              db.prepare(`UPDATE coupons SET used_count = used_count + 1 WHERE id = ?`).run(coupon.id);
            }
          }
        }

        // Delivery calculation
        const deliveryCharges =
          calculatedSubtotal >= settings.freeDeliveryThreshold ? 0 : settings.flatDeliveryCharge;

        const totalAmount = Math.max(0, calculatedSubtotal - discountAmount + deliveryCharges);

        // Generate Order Number: JB-2026-XXXX
        const countRow = db.prepare(`SELECT COALESCE(MAX(id), 100) as maxId FROM orders`).get() as { maxId: number };
        const orderNumber = `JB-2026-${1400 + countRow.maxId}`;

        // Insert Order
        const orderInsert = db
          .prepare(
            `INSERT INTO orders (
              order_number, user_id, customer_name, customer_email, customer_phone,
              shipping_address, shipping_city, shipping_province, shipping_postal_code, delivery_instructions,
              subtotal, delivery_charges, discount_amount, total_amount, payment_method, payment_status,
              order_status, coupon_code
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'placed', ?)`
          )
          .run(
            orderNumber,
            req.authUser?.id ?? null,
            String(customerName).trim(),
            String(customerEmail || '').trim(),
            String(customerPhone).trim(),
            String(shippingAddress).trim(),
            String(shippingCity).trim(),
            String(shippingProvince).trim(),
            String(shippingPostalCode || '').trim(),
            String(deliveryInstructions || '').trim(),
            calculatedSubtotal,
            deliveryCharges,
            discountAmount,
            totalAmount,
            paymentMethod,
            appliedCouponCode
          );

        const orderId = Number(orderInsert.lastInsertRowid);

        // Insert Order Items and deduct inventory
        const itemStmt = db.prepare(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_sku, fabric_type, color_name, color_hex,
            quantity, unit_price, total_price, suit_length, image_url
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );

        for (const it of resolvedItems) {
          itemStmt.run(
            orderId,
            it.productId,
            it.productName,
            it.productSku,
            it.fabricType,
            it.colorName,
            it.colorHex,
            it.quantity,
            it.unitPrice,
            it.totalPrice,
            it.suitLength,
            it.imageUrl
          );

          // Deduct stock
          db.prepare(
            `UPDATE products SET stock_quantity = MAX(0, stock_quantity - ?), updated_at = datetime('now') WHERE id = ?`
          ).run(it.quantity, it.productId);

          // Record inventory log
          db.prepare(
            `INSERT INTO inventory_logs (product_id, quantity_delta, reason, reference_order_id) VALUES (?, ?, ?, ?)`
          ).run(it.productId, -it.quantity, `Customer Order #${orderNumber}`, orderId);
        }

        return orderId;
      });

      const order = getOrderByIdOrNumber(createdOrderId)!;
      io.emit('order:created', order);

      res.status(201).json({
        success: true,
        order,
        orderNumber: order.orderNumber,
      });
    } catch (err: any) {
      console.error('Checkout error:', err);
      res.status(400).json({ error: err.message || 'Checkout failed' });
    }
  });

  // Order Tracking
  router.get('/orders/track/:lookup', (req, res) => {
    try {
      const lookup = String(req.params.lookup || '').trim();
      if (!lookup) {
        return res.status(400).json({ error: 'Enter an order number, phone number, or email.' });
      }

      let order: Order | null = null;
      if (lookup.toUpperCase().startsWith('JB-')) {
        order = getOrderByIdOrNumber(lookup.toUpperCase());
      } else if (lookup.includes('@')) {
        const row = db.prepare(`SELECT id FROM orders WHERE LOWER(customer_email) = ? ORDER BY id DESC LIMIT 1`).get(lookup.toLowerCase()) as { id: number } | undefined;
        order = row ? getOrderByIdOrNumber(row.id) : null;
      } else {
        const digits = lookup.replace(/[^0-9]/g, '');
        if (digits.length >= 7) {
          const rows = db.prepare(`SELECT id, customer_phone FROM orders ORDER BY id DESC`).all() as Array<{ id: number; customer_phone: string }>;
          const lookupVariants = [digits, digits.startsWith('0') ? `92${digits.slice(1)}` : digits, digits.startsWith('92') ? `0${digits.slice(2)}` : digits];
          const match = rows.find((row) => {
            const storedDigits = String(row.customer_phone || '').replace(/[^0-9]/g, '');
            return lookupVariants.some((variant) => storedDigits.endsWith(variant) || variant.endsWith(storedDigits));
          });
          order = match ? getOrderByIdOrNumber(match.id) : null;
        }
      }

      if (!order) {
        return res.status(404).json({ error: 'No order found for this order number, phone number, or email.' });
      }

      res.json({ order });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to look up order' });
    }
  });

  // Submit Customer Review
  router.post('/reviews', (req, res) => {
    try {
      const { productId, userName, userCity, userEmail, rating, reviewText } = req.body || {};
      if (!productId || !userName || !rating || !reviewText) {
        return res.status(400).json({ error: 'Please provide product, your name, rating, and review comments.' });
      }

      const numRating = Math.max(1, Math.min(5, Number(rating)));

      const info = db
        .prepare(
          `INSERT INTO reviews (product_id, user_name, user_city, user_email, rating, review_text, status)
           VALUES (?, ?, ?, ?, ?, ?, 'approved')`
        )
        .run(
          Number(productId),
          String(userName).trim(),
          String(userCity || 'Lahore').trim(),
          String(userEmail || '').trim(),
          numRating,
          String(reviewText).trim()
        );

      // Recalculate product rating average
      const agg = db
        .prepare(`SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM reviews WHERE product_id = ? AND status = 'approved'`)
        .get(Number(productId)) as { avg_rating: number; cnt: number };

      if (agg) {
        db.prepare(`UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?`).run(
          Number(agg.avg_rating.toFixed(1)),
          agg.cnt,
          Number(productId)
        );
      }

      res.status(201).json({
        success: true,
        reviewId: info.lastInsertRowid,
        message: 'Thank you! Your fabric review has been published.',
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to submit review' });
    }
  });

  // Newsletter subscription
  router.post('/newsletter', (req, res) => {
    const { email } = req.body || {};
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    res.json({
      success: true,
      message: 'Thank you for subscribing to JUTT BROTHERS luxury fabric previews and exclusive Eid drops.',
    });
  });

  return router;
}
