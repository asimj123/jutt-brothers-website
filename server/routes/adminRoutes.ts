import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { db, withTransaction } from '../db.ts';
import { type AuthedRequest, requireAdmin } from '../auth.ts';
import {
  getAllProducts,
  getAllCategories,
  getAllCollections,
  getHomepageBanners,
  getWebsiteSettings,
  getProductByIdOrSlug,
  getOrderByIdOrNumber,
} from '../queries.ts';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createAdminRouter(io: SocketIOServer) {
  const router = Router();

  // Protect all admin routes with requireAdmin
  router.use(requireAdmin);

  // 1. Admin Dashboard Analytics
  router.get('/analytics', (_req, res) => {
    try {
      const ordersCount = (db.prepare(`SELECT COUNT(*) as cnt FROM orders`).get() as any)?.cnt || 0;
      const totalRevenue = (db.prepare(`SELECT COALESCE(SUM(total_amount), 0) as rev FROM orders WHERE order_status != 'cancelled'`).get() as any)?.rev || 0;
      const totalCustomers = (db.prepare(`SELECT COUNT(DISTINCT customer_phone) as cnt FROM orders`).get() as any)?.cnt || 0;
      const lowStockCount = (db.prepare(`SELECT COUNT(*) as cnt FROM products WHERE stock_quantity <= 10 AND is_active = 1`).get() as any)?.cnt || 0;
      const activeProductsCount = (db.prepare(`SELECT COUNT(*) as cnt FROM products WHERE is_active = 1`).get() as any)?.cnt || 0;

      // Recent 10 orders
      const recentOrders = db
        .prepare(`SELECT * FROM orders ORDER BY id DESC LIMIT 10`)
        .all()
        .map((o: any) => getOrderByIdOrNumber(o.id));

      // Sales by category
      const categorySales = db
        .prepare(`
          SELECT c.name, COUNT(oi.id) as units_sold, COALESCE(SUM(oi.total_price), 0) as revenue
          FROM categories c
          JOIN products p ON p.category_id = c.id
          JOIN order_items oi ON oi.product_id = p.id
          GROUP BY c.id
          ORDER BY revenue DESC
        `)
        .all();

      // Top selling fabrics
      const topFabrics = db
        .prepare(`
          SELECT oi.product_name, oi.fabric_type, SUM(oi.quantity) as suits_sold, SUM(oi.total_price) as total_revenue
          FROM order_items oi
          GROUP BY oi.product_id
          ORDER BY suits_sold DESC
          LIMIT 5
        `)
        .all();

      res.json({
        kpis: {
          totalRevenue,
          ordersCount,
          totalCustomers,
          lowStockCount,
          activeProductsCount,
        },
        recentOrders,
        categorySales,
        topFabrics,
      });
    } catch (err: any) {
      console.error('Admin analytics error:', err);
      res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  });

  // 2. Product Management
  router.get('/products', (_req, res) => {
    try {
      const products = getAllProducts({ includeInactive: true });
      res.json({ products });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  });

  router.post('/products', (req: AuthedRequest, res) => {
    try {
      const {
        name,
        slug,
        sku,
        categoryId,
        collectionId = null,
        fabricType,
        season = 'All Season',
        occasion = 'Formal',
        description = '',
        shortDescription = '',
        price,
        originalPrice = null,
        discountPercent = null,
        suitLength = '4.5 Meters Unstitched',
        fabricWidth = '54-56 Inches (Bara Arz)',
        composition = '',
        weave = '',
        finishing = '',
        isNewArrival = true,
        isBestseller = false,
        isFeatured = false,
        isActive = true,
        stockQuantity = 40,
        washingInstructions = '',
        colors = [],
        images = [],
      } = req.body || {};

      if (!name || !price || !fabricType || !categoryId) {
        return res.status(400).json({ error: 'Product name, price, fabric type, and category are required' });
      }

      const generatedSlug = slug
        ? String(slug).trim().toLowerCase()
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      const generatedSku = sku
        ? String(sku).trim().toUpperCase()
        : `JB-${Math.floor(1000 + Math.random() * 9000)}`;

      const newId = withTransaction(() => {
        const stmt = db.prepare(`
          INSERT INTO products (
            name, slug, sku, category_id, collection_id, fabric_type, season, occasion,
            description, short_description, price, original_price, discount_percent,
            suit_length, fabric_width, composition, weave, finishing,
            is_new_arrival, is_bestseller, is_featured, is_active, stock_quantity,
            washing_instructions
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const info = stmt.run(
          String(name).trim(),
          generatedSlug,
          generatedSku,
          Number(categoryId),
          collectionId ? Number(collectionId) : null,
          String(fabricType).trim(),
          String(season),
          String(occasion),
          String(description),
          String(shortDescription),
          Number(price),
          originalPrice ? Number(originalPrice) : null,
          discountPercent ? Number(discountPercent) : null,
          String(suitLength),
          String(fabricWidth),
          String(composition),
          String(weave),
          String(finishing),
          isNewArrival ? 1 : 0,
          isBestseller ? 1 : 0,
          isFeatured ? 1 : 0,
          isActive ? 1 : 0,
          Number(stockQuantity),
          String(washingInstructions)
        );

        const prodId = Number(info.lastInsertRowid);

        // Insert colors
        if (Array.isArray(colors) && colors.length > 0) {
          const colorStmt = db.prepare(
            `INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, ?, ?, 1)`
          );
          for (const c of colors) {
            colorStmt.run(prodId, String(c.colorName || 'Classic'), String(c.colorHex || '#17263D'));
          }
        } else {
          // Default color
          db.prepare(`INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, 'Natural White', '#F8F5EF', 1)`).run(prodId);
        }

        // Insert images
        if (Array.isArray(images) && images.length > 0) {
          const imgStmt = db.prepare(
            `INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)`
          );
          images.forEach((img: any, idx: number) => {
            imgStmt.run(
              prodId,
              String(img.imageUrl),
              String(img.label || 'Fabric View'),
              img.isPrimary ? 1 : idx === 0 ? 1 : 0,
              idx
            );
          });
        }

        return prodId;
      });

      const created = getProductByIdOrSlug(newId);
      res.status(201).json({ success: true, product: created });
    } catch (err: any) {
      console.error('Create product error:', err);
      res.status(400).json({ error: err.message || 'Failed to create product' });
    }
  });

  router.patch('/products/:id', (req: AuthedRequest, res) => {
    try {
      const prodId = Number(req.params.id);
      const existing = getProductByIdOrSlug(prodId);
      if (!existing) return res.status(404).json({ error: 'Product not found' });

      const b = req.body || {};

      withTransaction(() => {
        db.prepare(`
          UPDATE products SET
            name = COALESCE(?, name),
            slug = COALESCE(?, slug),
            sku = COALESCE(?, sku),
            category_id = COALESCE(?, category_id),
            collection_id = ?,
            fabric_type = COALESCE(?, fabric_type),
            season = COALESCE(?, season),
            occasion = COALESCE(?, occasion),
            description = COALESCE(?, description),
            short_description = COALESCE(?, short_description),
            price = COALESCE(?, price),
            original_price = ?,
            discount_percent = ?,
            suit_length = COALESCE(?, suit_length),
            fabric_width = COALESCE(?, fabric_width),
            composition = COALESCE(?, composition),
            weave = COALESCE(?, weave),
            finishing = COALESCE(?, finishing),
            is_new_arrival = COALESCE(?, is_new_arrival),
            is_bestseller = COALESCE(?, is_bestseller),
            is_featured = COALESCE(?, is_featured),
            is_active = COALESCE(?, is_active),
            stock_quantity = COALESCE(?, stock_quantity),
            washing_instructions = COALESCE(?, washing_instructions),
            updated_at = datetime('now')
          WHERE id = ?
        `).run(
          b.name !== undefined ? String(b.name).trim() : null,
          b.slug !== undefined ? String(b.slug).trim() : null,
          b.sku !== undefined ? String(b.sku).trim() : null,
          b.categoryId !== undefined ? Number(b.categoryId) : null,
          b.collectionId !== undefined ? (b.collectionId ? Number(b.collectionId) : null) : existing.collectionId,
          b.fabricType !== undefined ? String(b.fabricType).trim() : null,
          b.season !== undefined ? String(b.season) : null,
          b.occasion !== undefined ? String(b.occasion) : null,
          b.description !== undefined ? String(b.description) : null,
          b.shortDescription !== undefined ? String(b.shortDescription) : null,
          b.price !== undefined ? Number(b.price) : null,
          b.originalPrice !== undefined ? (b.originalPrice ? Number(b.originalPrice) : null) : existing.originalPrice,
          b.discountPercent !== undefined ? (b.discountPercent ? Number(b.discountPercent) : null) : existing.discountPercent,
          b.suitLength !== undefined ? String(b.suitLength) : null,
          b.fabricWidth !== undefined ? String(b.fabricWidth) : null,
          b.composition !== undefined ? String(b.composition) : null,
          b.weave !== undefined ? String(b.weave) : null,
          b.finishing !== undefined ? String(b.finishing) : null,
          b.isNewArrival !== undefined ? (b.isNewArrival ? 1 : 0) : null,
          b.isBestseller !== undefined ? (b.isBestseller ? 1 : 0) : null,
          b.isFeatured !== undefined ? (b.isFeatured ? 1 : 0) : null,
          b.isActive !== undefined ? (b.isActive ? 1 : 0) : null,
          b.stockQuantity !== undefined ? Number(b.stockQuantity) : null,
          b.washingInstructions !== undefined ? String(b.washingInstructions) : null,
          prodId
        );

        // Update colors if provided
        if (Array.isArray(b.colors)) {
          db.prepare(`DELETE FROM product_colors WHERE product_id = ?`).run(prodId);
          const cStmt = db.prepare(
            `INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, ?, ?, ?)`
          );
          for (const c of b.colors) {
            cStmt.run(prodId, String(c.colorName), String(c.colorHex), c.inStock !== false ? 1 : 0);
          }
        }

        // Replace the product gallery so uploads, deletes, order, and primary image persist.
        if (Array.isArray(b.images)) {
          db.prepare(`DELETE FROM product_images WHERE product_id = ?`).run(prodId);
          const imageStmt = db.prepare(
            `INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)`
          );
          b.images.forEach((image: any, index: number) => {
            const imageUrl = String(image.imageUrl || '').trim();
            if (!imageUrl) return;
            imageStmt.run(
              prodId,
              imageUrl,
              String(image.label || 'Fabric View'),
              image.isPrimary || (index === 0 && !b.images.some((item: any) => item.isPrimary)) ? 1 : 0,
              index
            );
          });
        }
      });

      const updated = getProductByIdOrSlug(prodId);
      res.json({ success: true, product: updated });
    } catch (err: any) {
      console.error('Update product error:', err);
      res.status(400).json({ error: err.message || 'Failed to update product' });
    }
  });

  router.delete('/products/:id', (_req, res) => {
    try {
      const prodId = Number(_req.params.id);
      db.prepare(`DELETE FROM products WHERE id = ?`).run(prodId);
      res.json({ success: true, message: 'Product deleted' });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete product' });
    }
  });

  router.post('/products/:id/duplicate', (req, res) => {
    try {
      const prodId = Number(req.params.id);
      const original = getProductByIdOrSlug(prodId);
      if (!original) return res.status(404).json({ error: 'Product not found' });

      const newId = withTransaction(() => {
        const copyName = `${original.name} (Copy)`;
        const copySlug = `${original.slug}-copy-${Date.now().toString(36)}`;
        const copySku = `JB-${Math.floor(1000 + Math.random() * 9000)}`;

        const info = db.prepare(`
          INSERT INTO products (
            name, slug, sku, category_id, collection_id, fabric_type, season, occasion,
            description, short_description, price, original_price, discount_percent,
            suit_length, fabric_width, composition, weave, finishing,
            is_new_arrival, is_bestseller, is_featured, is_active, stock_quantity,
            washing_instructions
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          copyName,
          copySlug,
          copySku,
          original.categoryId,
          original.collectionId,
          original.fabricType,
          original.season,
          original.occasion,
          original.description,
          original.shortDescription,
          original.price,
          original.originalPrice,
          original.discountPercent,
          original.suitLength,
          original.fabricWidth,
          original.composition,
          original.weave,
          original.finishing,
          1,
          0,
          0,
          1,
          original.stockQuantity,
          original.washingInstructions
        );

        const newProdId = Number(info.lastInsertRowid);

        // Copy colors
        const cStmt = db.prepare(`INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, ?, ?, ?)`);
        for (const c of original.colors) {
          cStmt.run(newProdId, c.colorName, c.colorHex, c.inStock ? 1 : 0);
        }

        // Copy images
        const iStmt = db.prepare(`INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)`);
        original.images.forEach((img, idx) => {
          iStmt.run(newProdId, img.imageUrl, img.label, img.isPrimary ? 1 : 0, idx);
        });

        return newProdId;
      });

      const duplicated = getProductByIdOrSlug(newId);
      res.status(201).json({ success: true, product: duplicated });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to duplicate product' });
    }
  });

  // 3. Product Images Manager (PLUS button support)
  router.post('/products/:id/images', (req, res) => {
    try {
      const prodId = Number(req.params.id);
      const { imageUrl, label = 'Fabric View', isPrimary = false, sortOrder = 0, altText = '' } = req.body || {};

      if (!imageUrl || typeof imageUrl !== 'string') {
        return res.status(400).json({ error: 'Image URL is required' });
      }

      withTransaction(() => {
        if (isPrimary) {
          db.prepare(`UPDATE product_images SET is_primary = 0 WHERE product_id = ?`).run(prodId);
        }
        db.prepare(`
          INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order, alt_text)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(prodId, imageUrl.trim(), String(label), isPrimary ? 1 : 0, Number(sortOrder), String(altText));
      });

      const updated = getProductByIdOrSlug(prodId);
      res.status(201).json({ success: true, images: updated?.images, product: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to add image' });
    }
  });

  router.delete('/products/:id/images/:imageId', (req, res) => {
    try {
      const prodId = Number(req.params.id);
      const imgId = Number(req.params.imageId);

      db.prepare(`DELETE FROM product_images WHERE id = ? AND product_id = ?`).run(imgId, prodId);
      const updated = getProductByIdOrSlug(prodId);
      res.json({ success: true, images: updated?.images, product: updated });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete image' });
    }
  });

  router.patch('/products/:id/images/:imageId/primary', (req, res) => {
    try {
      const prodId = Number(req.params.id);
      const imgId = Number(req.params.imageId);

      withTransaction(() => {
        db.prepare(`UPDATE product_images SET is_primary = 0 WHERE product_id = ?`).run(prodId);
        db.prepare(`UPDATE product_images SET is_primary = 1 WHERE id = ? AND product_id = ?`).run(imgId, prodId);
      });

      const updated = getProductByIdOrSlug(prodId);
      res.json({ success: true, images: updated?.images, product: updated });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to set primary image' });
    }
  });

  // 4. Categories & Collections CRUD
  router.get('/categories', (_req, res) => {
    res.json({ categories: getAllCategories() });
  });

  router.post('/categories', (req, res) => {
    try {
      const { name, slug, description = '', imageUrl = '', bannerUrl = '', sortOrder = 0 } = req.body || {};
      if (!name) return res.status(400).json({ error: 'Category name is required' });

      const catSlug = slug
        ? String(slug).trim().toLowerCase()
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      const info = db.prepare(`
        INSERT INTO categories (name, slug, description, image_url, banner_url, sort_order)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(String(name).trim(), catSlug, String(description), String(imageUrl), String(bannerUrl), Number(sortOrder));

      res.status(201).json({ success: true, categoryId: info.lastInsertRowid, categories: getAllCategories() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to create category' });
    }
  });

  router.patch('/categories/:id', (req, res) => {
    try {
      const catId = Number(req.params.id);
      const b = req.body || {};
      db.prepare(`
        UPDATE categories SET
          name = COALESCE(?, name),
          slug = COALESCE(?, slug),
          description = COALESCE(?, description),
          image_url = COALESCE(?, image_url),
          banner_url = COALESCE(?, banner_url),
          sort_order = COALESCE(?, sort_order),
          is_active = COALESCE(?, is_active)
        WHERE id = ?
      `).run(
        b.name ? String(b.name).trim() : null,
        b.slug ? String(b.slug).trim() : null,
        b.description !== undefined ? String(b.description) : null,
        b.imageUrl !== undefined ? String(b.imageUrl) : null,
        b.bannerUrl !== undefined ? String(b.bannerUrl) : null,
        b.sortOrder !== undefined ? Number(b.sortOrder) : null,
        b.isActive !== undefined ? (b.isActive ? 1 : 0) : null,
        catId
      );

      res.json({ success: true, categories: getAllCategories() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update category' });
    }
  });

  router.delete('/categories/:id', (req, res) => {
    try {
      const catId = Number(req.params.id);
      db.prepare(`UPDATE categories SET is_active = 0 WHERE id = ?`).run(catId);
      res.json({ success: true, categories: getAllCategories() });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete category' });
    }
  });

  // Collections
  router.get('/collections', (_req, res) => {
    res.json({ collections: getAllCollections() });
  });

  router.post('/collections', (req, res) => {
    try {
      const { name, slug, description = '', imageUrl = '', sortOrder = 0 } = req.body || {};
      if (!name) return res.status(400).json({ error: 'Collection name is required' });

      const colSlug = slug
        ? String(slug).trim().toLowerCase()
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      const info = db.prepare(`
        INSERT INTO collections (name, slug, description, image_url, sort_order)
        VALUES (?, ?, ?, ?, ?)
      `).run(String(name).trim(), colSlug, String(description), String(imageUrl), Number(sortOrder));

      res.status(201).json({ success: true, collectionId: info.lastInsertRowid, collections: getAllCollections() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to create collection' });
    }
  });

  router.patch('/collections/:id', (req, res) => {
    try {
      const colId = Number(req.params.id);
      const b = req.body || {};
      db.prepare(`
        UPDATE collections SET
          name = COALESCE(?, name),
          slug = COALESCE(?, slug),
          description = COALESCE(?, description),
          image_url = COALESCE(?, image_url),
          sort_order = COALESCE(?, sort_order),
          is_active = COALESCE(?, is_active)
        WHERE id = ?
      `).run(
        b.name ? String(b.name).trim() : null,
        b.slug ? String(b.slug).trim() : null,
        b.description !== undefined ? String(b.description) : null,
        b.imageUrl !== undefined ? String(b.imageUrl) : null,
        b.sortOrder !== undefined ? Number(b.sortOrder) : null,
        b.isActive !== undefined ? (b.isActive ? 1 : 0) : null,
        colId
      );

      res.json({ success: true, collections: getAllCollections() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update collection' });
    }
  });

  // 5. Orders Management
  router.get('/orders', (req, res) => {
    try {
      const status = req.query.status ? String(req.query.status) : undefined;
      const search = req.query.search ? String(req.query.search).trim() : undefined;

      let sql = `SELECT * FROM orders WHERE 1=1`;
      const params: any[] = [];

      if (status && status !== 'all') {
        sql += ` AND order_status = ?`;
        params.push(status);
      }
      if (search) {
        sql += ` AND (order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR shipping_city LIKE ?)`;
        const q = `%${search}%`;
        params.push(q, q, q, q);
      }

      sql += ` ORDER BY id DESC LIMIT 100`;
      const rows = db.prepare(sql).all(...params) as any[];
      const orders = rows.map((r) => getOrderByIdOrNumber(r.id));

      res.json({ orders });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  router.patch('/orders/:id', (req, res) => {
    try {
      const orderId = Number(req.params.id);
      const { orderStatus, paymentStatus, trackingCourier, trackingNumber, notes } = req.body || {};

      db.prepare(`
        UPDATE orders SET
          order_status = COALESCE(?, order_status),
          payment_status = COALESCE(?, payment_status),
          tracking_courier = COALESCE(?, tracking_courier),
          tracking_number = COALESCE(?, tracking_number),
          notes = COALESCE(?, notes),
          updated_at = datetime('now')
        WHERE id = ?
      `).run(
        orderStatus || null,
        paymentStatus || null,
        trackingCourier !== undefined ? trackingCourier : null,
        trackingNumber !== undefined ? trackingNumber : null,
        notes !== undefined ? notes : null,
        orderId
      );

      const updated = getOrderByIdOrNumber(orderId);
      io.emit('order:updated', updated);

      res.json({ success: true, order: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update order' });
    }
  });

  // 6. Inventory Adjustments
  router.get('/inventory', (_req, res) => {
    try {
      const items = db.prepare(`
        SELECT p.id, p.name, p.sku, p.fabric_type, p.price, p.stock_quantity, p.is_active, c.name as category_name
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        ORDER BY p.stock_quantity ASC
      `).all();

      const logs = db.prepare(`
        SELECT l.*, p.name as product_name
        FROM inventory_logs l
        JOIN products p ON p.id = l.product_id
        ORDER BY l.id DESC
        LIMIT 50
      `).all();

      res.json({ items, logs });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch inventory' });
    }
  });

  router.post('/inventory/:id/adjust', (req, res) => {
    try {
      const prodId = Number(req.params.id);
      const { delta, reason = 'Manual Stock Adjustment' } = req.body || {};
      const numDelta = Number(delta);

      if (isNaN(numDelta) || numDelta === 0) {
        return res.status(400).json({ error: 'Valid non-zero adjustment delta is required' });
      }

      withTransaction(() => {
        db.prepare(`UPDATE products SET stock_quantity = MAX(0, stock_quantity + ?), updated_at = datetime('now') WHERE id = ?`).run(
          numDelta,
          prodId
        );
        db.prepare(`INSERT INTO inventory_logs (product_id, quantity_delta, reason) VALUES (?, ?, ?)`).run(
          prodId,
          numDelta,
          String(reason)
        );
      });

      const updated = getProductByIdOrSlug(prodId);
      res.json({ success: true, product: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to adjust stock' });
    }
  });

  // 7. Coupons CRUD
  router.get('/coupons', (_req, res) => {
    try {
      const coupons = db.prepare(`SELECT * FROM coupons ORDER BY id DESC`).all();
      res.json({ coupons });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch coupons' });
    }
  });

  router.post('/coupons', (req, res) => {
    try {
      const { code, discountType = 'percentage', discountValue, minOrderAmount = 0, maxDiscount = null, usageLimit = 500, expiresAt = null } = req.body || {};
      if (!code || !discountValue) {
        return res.status(400).json({ error: 'Coupon code and discount value are required' });
      }

      db.prepare(`
        INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, usage_limit, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        String(code).trim().toUpperCase(),
        String(discountType),
        Number(discountValue),
        Number(minOrderAmount),
        maxDiscount ? Number(maxDiscount) : null,
        Number(usageLimit),
        expiresAt || null
      );

      const coupons = db.prepare(`SELECT * FROM coupons ORDER BY id DESC`).all();
      res.status(201).json({ success: true, coupons });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to create coupon' });
    }
  });

  router.delete('/coupons/:id', (req, res) => {
    try {
      db.prepare(`DELETE FROM coupons WHERE id = ?`).run(Number(req.params.id));
      const coupons = db.prepare(`SELECT * FROM coupons ORDER BY id DESC`).all();
      res.json({ success: true, coupons });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete coupon' });
    }
  });

  // 8. Homepage Banners & CMS
  router.get('/banners', (_req, res) => {
    const banners = db.prepare(`SELECT * FROM homepage_banners ORDER BY sort_order ASC, id ASC`).all() as any[];
    res.json({ banners: banners.map((r) => ({
      id: r.id,
      eyebrow: r.eyebrow,
      heading: r.heading,
      subheading: r.subheading,
      buttonText1: r.button_text_1,
      buttonLink1: r.button_link_1,
      buttonText2: r.button_text_2,
      buttonLink2: r.button_link_2,
      desktopImageUrl: r.desktop_image_url,
      mobileImageUrl: r.mobile_image_url,
      badgeText: r.badge_text,
      desktopPosition: r.desktop_position || '50% 50%',
      mobilePosition: r.mobile_position || '50% 50%',
      desktopZoom: Number(r.desktop_zoom ?? 1),
      mobileZoom: Number(r.mobile_zoom ?? 1),
      overlayOpacity: Number(r.overlay_opacity ?? 35),
      sortOrder: r.sort_order,
      isActive: Boolean(r.is_active),
    })) });
  });

  router.post('/banners', (req, res) => {
    try {
      const {
        eyebrow = '',
        heading,
        subheading = '',
        buttonText1 = 'Explore Collection',
        buttonLink1 = '/shop',
        buttonText2 = 'Shop Now',
        buttonLink2 = '/shop',
        desktopImageUrl,
        mobileImageUrl = '',
        badgeText = '',
        desktopPosition = '50% 50%',
        mobilePosition = '50% 50%',
        desktopZoom = 1,
        mobileZoom = 1,
        overlayOpacity = 35,
        sortOrder = 0,
      } = req.body || {};

      if (!heading || !desktopImageUrl) {
        return res.status(400).json({ error: 'Heading and desktop banner image URL are required' });
      }

      db.prepare(`
        INSERT INTO homepage_banners (
          eyebrow, heading, subheading, button_text_1, button_link_1, button_text_2, button_link_2,
          desktop_image_url, mobile_image_url, badge_text, sort_order,
          desktop_position, mobile_position, desktop_zoom, mobile_zoom, overlay_opacity
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        String(eyebrow),
        String(heading),
        String(subheading),
        String(buttonText1),
        String(buttonLink1),
        String(buttonText2),
        String(buttonLink2),
        String(desktopImageUrl),
        String(mobileImageUrl || desktopImageUrl),
        String(badgeText),
        Number(sortOrder),
        String(desktopPosition),
        String(mobilePosition),
        Number(desktopZoom),
        Number(mobileZoom),
        Number(overlayOpacity)
      );

      res.status(201).json({ success: true, banners: getHomepageBanners() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to create banner' });
    }
  });

  router.patch('/banners/:id', (req, res) => {
    try {
      const bannerId = Number(req.params.id);
      const b = req.body || {};
      db.prepare(`
        UPDATE homepage_banners SET
          eyebrow = COALESCE(?, eyebrow),
          heading = COALESCE(?, heading),
          subheading = COALESCE(?, subheading),
          button_text_1 = COALESCE(?, button_text_1),
          button_link_1 = COALESCE(?, button_link_1),
          button_text_2 = COALESCE(?, button_text_2),
          button_link_2 = COALESCE(?, button_link_2),
          desktop_image_url = COALESCE(?, desktop_image_url),
          mobile_image_url = COALESCE(?, mobile_image_url),
          badge_text = COALESCE(?, badge_text),
          desktop_position = COALESCE(?, desktop_position),
          mobile_position = COALESCE(?, mobile_position),
          desktop_zoom = COALESCE(?, desktop_zoom),
          mobile_zoom = COALESCE(?, mobile_zoom),
          overlay_opacity = COALESCE(?, overlay_opacity),
          sort_order = COALESCE(?, sort_order),
          is_active = COALESCE(?, is_active)
        WHERE id = ?
      `).run(
        b.eyebrow !== undefined ? String(b.eyebrow) : null,
        b.heading !== undefined ? String(b.heading) : null,
        b.subheading !== undefined ? String(b.subheading) : null,
        b.buttonText1 !== undefined ? String(b.buttonText1) : null,
        b.buttonLink1 !== undefined ? String(b.buttonLink1) : null,
        b.buttonText2 !== undefined ? String(b.buttonText2) : null,
        b.buttonLink2 !== undefined ? String(b.buttonLink2) : null,
        b.desktopImageUrl !== undefined ? String(b.desktopImageUrl) : null,
        b.mobileImageUrl !== undefined ? String(b.mobileImageUrl) : null,
        b.badgeText !== undefined ? String(b.badgeText) : null,
        b.desktopPosition !== undefined ? String(b.desktopPosition) : null,
        b.mobilePosition !== undefined ? String(b.mobilePosition) : null,
        b.desktopZoom !== undefined ? Number(b.desktopZoom) : null,
        b.mobileZoom !== undefined ? Number(b.mobileZoom) : null,
        b.overlayOpacity !== undefined ? Number(b.overlayOpacity) : null,
        b.sortOrder !== undefined ? Number(b.sortOrder) : null,
        b.isActive !== undefined ? (b.isActive ? 1 : 0) : null,
        bannerId
      );

      res.json({ success: true, banners: getHomepageBanners() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update banner' });
    }
  });

  router.delete('/orders/:id', (req, res) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const deleted = withTransaction(() => {
        const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(orderId) as { id: number } | undefined;
        if (!existing) return 0;
        db.prepare('DELETE FROM order_items WHERE order_id = ?').run(orderId);
        return db.prepare('DELETE FROM orders WHERE id = ?').run(orderId).changes;
      });

      if (deleted === 0) {
        return res.status(404).json({ error: 'Order not found or already deleted' });
      }
      res.json({ success: true, deleted: 1, orderId });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Could not delete order' });
    }
  });

  router.post('/orders/bulk-delete', (req, res) => {
    try {
      const rawIds = Array.isArray(req.body?.orderIds) ? req.body.orderIds : [];
      const orderIds = [...new Set(rawIds.map((id: any) => Number(id)).filter((id: number) => Number.isInteger(id) && id > 0))];
      if (orderIds.length === 0) {
        return res.status(400).json({ error: 'Select at least one order to delete' });
      }

      const deleted = withTransaction(() => {
        let count = 0;
        for (const orderId of orderIds) {
          const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(orderId);
          if (!existing) continue;
          db.prepare('DELETE FROM order_items WHERE order_id = ?').run(orderId);
          count += db.prepare('DELETE FROM orders WHERE id = ?').run(orderId).changes;
        }
        return count;
      });

      res.json({ success: true, deleted, orderIds });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Could not delete selected orders' });
    }
  });

  router.delete('/banners/:id', (req, res) => {
    try {
      db.prepare(`DELETE FROM homepage_banners WHERE id = ?`).run(Number(req.params.id));
      res.json({ success: true, banners: getHomepageBanners() });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete banner' });
    }
  });

  router.get('/banners/uploads/list', (_req, res) => {
    try {
      const uploadsDir = path.resolve(process.cwd(), 'public/uploads');
      fs.mkdirSync(uploadsDir, { recursive: true });
      const files = fs.readdirSync(uploadsDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && /^.*\.(png|jpe?g|webp)$/i.test(entry.name))
        .sort((a, b) => b.name.localeCompare(a.name))
        .map((entry) => ({ name: entry.name, url: `/uploads/${entry.name}` }));
      res.json({ files });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Could not list uploaded images' });
    }
  });

  router.delete('/banners/assets/:filename', (req, res) => {
    try {
      const filename = path.basename(String(req.params.filename));
      const assetsDir = path.resolve(process.cwd(), 'public/assets/fabrics');
      const filePath = path.join(assetsDir, filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Attached image not found' });
      }
      fs.unlinkSync(filePath);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Could not delete attached image' });
    }
  });

  router.delete('/banners/uploads/:filename', (req, res) => {
    try {
      const filename = path.basename(String(req.params.filename));
      const uploadsDir = path.resolve(process.cwd(), 'public/uploads');
      const filePath = path.join(uploadsDir, filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Image not found' });
      }
      fs.unlinkSync(filePath);
      db.prepare(`UPDATE homepage_banners SET desktop_image_url = CASE WHEN desktop_image_url = ? THEN '' ELSE desktop_image_url END, mobile_image_url = CASE WHEN mobile_image_url = ? THEN '' ELSE mobile_image_url END WHERE desktop_image_url = ? OR mobile_image_url = ?`).run(`/uploads/${filename}`, `/uploads/${filename}`, `/uploads/${filename}`, `/uploads/${filename}`);
      db.prepare(`DELETE FROM homepage_banners WHERE (desktop_image_url = '' OR desktop_image_url IS NULL) AND (mobile_image_url = '' OR mobile_image_url IS NULL)`).run();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Could not delete uploaded image' });
    }
  });

  router.post('/banners/upload', (req, res) => {
    try {
      const { dataUrl, filename = 'banner-image' } = req.body || {};
      if (typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Image data is required' });
      }

      const match = dataUrl.match(/^data:(image\/png|image\/jpeg|image\/webp);base64,(.+)$/i);
      if (!match) {
        return res.status(400).json({ error: 'Only PNG, JPG, or WebP images are allowed' });
      }

      const buffer = Buffer.from(match[2], 'base64');
      if (!buffer.length) {
        return res.status(400).json({ error: 'The selected image is empty' });
      }
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'Image exceeds the 10 MB limit' });
      }

      const extension = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
      const safeName = String(filename)
        .replace(/[^a-z0-9._-]/gi, '-')
        .replace(/\.(png|jpe?g|webp)$/i, '')
        .slice(0, 80) || 'banner-image';
      if (process.env.VERCEL || process.env.VERCEL_ENV) {
        const dataUrl = `data:${match[1]};base64,${match[2]}`;
        res.status(201).json({ success: true, imageUrl: dataUrl, persistent: false });
        return;
      }

      const uniqueName = `${safeName}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${extension}`;
      const uploadsDir = path.resolve(process.cwd(), 'public/uploads');
      fs.mkdirSync(uploadsDir, { recursive: true });
      fs.writeFileSync(path.join(uploadsDir, uniqueName), buffer);

      res.status(201).json({ success: true, imageUrl: `/uploads/${uniqueName}`, persistent: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to upload banner image' });
    }
  });

  // 9. Website Settings
  router.get('/settings', (_req, res) => {
    res.json({ settings: getWebsiteSettings() });
  });

  router.patch('/settings', (req, res) => {
    try {
      const b = req.body || {};
      db.prepare(`
        UPDATE website_settings SET
          site_name = COALESCE(?, site_name),
          tagline = COALESCE(?, tagline),
          phone = COALESCE(?, phone),
          whatsapp = COALESCE(?, whatsapp),
          customer_service = COALESCE(?, customer_service),
          email = COALESCE(?, email),
          address = COALESCE(?, address),
          announcement_text = COALESCE(?, announcement_text),
          announcement_enabled = COALESCE(?, announcement_enabled),
          free_delivery_threshold = COALESCE(?, free_delivery_threshold),
          flat_delivery_charge = COALESCE(?, flat_delivery_charge),
          bank_details_json = COALESCE(?, bank_details_json),
          return_policy = COALESCE(?, return_policy),
          shipping_policy = COALESCE(?, shipping_policy),
          privacy_policy = COALESCE(?, privacy_policy),
          terms_conditions = COALESCE(?, terms_conditions),
          updated_at = datetime('now')
        WHERE id = 1
      `).run(
        b.siteName !== undefined ? String(b.siteName) : null,
        b.tagline !== undefined ? String(b.tagline) : null,
        b.phone !== undefined ? String(b.phone) : null,
        b.whatsapp !== undefined ? String(b.whatsapp) : null,
        b.customerService !== undefined ? String(b.customerService) : null,
        b.email !== undefined ? String(b.email) : null,
        b.address !== undefined ? String(b.address) : null,
        b.announcementText !== undefined ? String(b.announcementText) : null,
        b.announcementEnabled !== undefined ? (b.announcementEnabled ? 1 : 0) : null,
        b.freeDeliveryThreshold !== undefined ? Number(b.freeDeliveryThreshold) : null,
        b.flatDeliveryCharge !== undefined ? Number(b.flatDeliveryCharge) : null,
        b.bankDetails ? JSON.stringify(b.bankDetails) : null,
        b.returnPolicy !== undefined ? String(b.returnPolicy) : null,
        b.shippingPolicy !== undefined ? String(b.shippingPolicy) : null,
        b.privacyPolicy !== undefined ? String(b.privacyPolicy) : null,
        b.termsConditions !== undefined ? String(b.termsConditions) : null
      );

      res.json({ success: true, settings: getWebsiteSettings() });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update website settings' });
    }
  });

  // 10. Reviews Management
  router.get('/reviews', (_req, res) => {
    try {
      const reviews = db.prepare(`
        SELECT r.*, p.name as product_name
        FROM reviews r
        LEFT JOIN products p ON p.id = r.product_id
        ORDER BY r.id DESC
      `).all();
      res.json({ reviews });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch reviews' });
    }
  });

  router.patch('/reviews/:id', (req, res) => {
    try {
      const reviewId = Number(req.params.id);
      const { status, isFeatured } = req.body || {};
      db.prepare(`
        UPDATE reviews SET
          status = COALESCE(?, status),
          is_featured = COALESCE(?, is_featured)
        WHERE id = ?
      `).run(
        status || null,
        isFeatured !== undefined ? (isFeatured ? 1 : 0) : null,
        reviewId
      );

      const reviews = db.prepare(`
        SELECT r.*, p.name as product_name
        FROM reviews r
        LEFT JOIN products p ON p.id = r.product_id
        ORDER BY r.id DESC
      `).all();
      res.json({ success: true, reviews });
    } catch (err: any) {
      res.status(400).json({ error: 'Failed to update review' });
    }
  });

  router.delete('/reviews/:id', (req, res) => {
    try {
      db.prepare(`DELETE FROM reviews WHERE id = ?`).run(Number(req.params.id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete review' });
    }
  });

  return router;
}
