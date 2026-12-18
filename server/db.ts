/**
 * Database layer for JUTT BROTHERS.
 *
 * - Production (Vercel): set DATABASE_URL (or POSTGRES_URL) to a hosted Postgres database
 *   (Supabase, Neon, Vercel Postgres...). Everything is stored there permanently.
 * - Local development: with no DATABASE_URL a SQLite file in ./data is used.
 *
 * All SQL in the app is written once with `?` placeholders and is translated for Postgres here.
 * Timestamps are stored as ISO-8601 TEXT so they sort and compare the same way in both engines.
 */
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { seedProducts } from './seedProducts.ts';

export type Row = Record<string, any>;

export interface Queryable {
  all<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Row>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  /** Runs an INSERT and returns the new row id. */
  insert(sql: string, params?: unknown[]): Promise<number>;
}

export interface Database extends Queryable {
  kind: 'sqlite' | 'postgres';
  exec(sql: string): Promise<void>;
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export const nowIso = () => new Date().toISOString();

function databaseUrl(): string {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  ).trim();
}

// ---------------------------------------------------------------------------
// Postgres adapter
// ---------------------------------------------------------------------------
function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function normalizeParams(params: unknown[] = []) {
  return params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p));
}

/** SSL is configured through the `ssl` option below, so drop the URL's own ssl query params
 * (e.g. Neon's "?sslmode=require&channel_binding=require") without breaking the rest of the URL. */
export function stripSslParams(url: string): string {
  try {
    const u = new URL(url);
    for (const key of ['sslmode', 'channel_binding', 'sslrootcert', 'sslcert', 'sslkey']) u.searchParams.delete(key);
    return u.toString();
  } catch {
    return url;
  }
}

async function createPostgres(url: string): Promise<Database> {
  const pg = (await import('pg')).default;
  // COUNT(*) / SUM over integers return int8 → parse as JS numbers
  pg.types.setTypeParser(20, (v: string) => Number(v));
  pg.types.setTypeParser(1700, (v: string) => Number(v));

  const needsSsl = !/localhost|127\.0\.0\.1/.test(url) && !/sslmode=disable/.test(url);
  const pool = new pg.Pool({
    connectionString: stripSslParams(url),
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    max: IS_SERVERLESS ? 3 : 10,
    idleTimeoutMillis: 10_000,
  });

  const make = (client: { query: (text: string, values?: unknown[]) => Promise<any> }): Queryable => ({
    async all(sql, params) {
      const r = await client.query(toPg(sql), normalizeParams(params));
      return r.rows;
    },
    async get(sql, params) {
      const r = await client.query(toPg(sql), normalizeParams(params));
      return r.rows[0];
    },
    async run(sql, params) {
      const r = await client.query(toPg(sql), normalizeParams(params));
      return { changes: r.rowCount ?? 0 };
    },
    async insert(sql, params) {
      const r = await client.query(`${toPg(sql)} RETURNING id`, normalizeParams(params));
      return Number(r.rows[0]?.id);
    },
  });

  const base = make(pool);
  return {
    kind: 'postgres',
    ...base,
    async exec(sql) {
      await pool.query(sql);
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(make(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

// ---------------------------------------------------------------------------
// SQLite adapter (local development)
// ---------------------------------------------------------------------------
async function createSqlite(): Promise<Database> {
  const { DatabaseSync } = await import('node:sqlite');
  const file =
    process.env.JB_DB_PATH?.trim() || path.resolve(process.cwd(), 'data', 'jb_store.sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new DatabaseSync(file);
  try {
    sqlite.exec('PRAGMA journal_mode = WAL;');
  } catch {
    /* ignore */
  }
  sqlite.exec('PRAGMA foreign_keys = ON;');

  const conv = (params: unknown[] = []) =>
    normalizeParams(params).map((p) => (Buffer.isBuffer(p) ? new Uint8Array(p) : p)) as any[];

  const q: Queryable = {
    async all(sql, params) {
      return sqlite.prepare(sql).all(...conv(params)) as any[];
    },
    async get(sql, params) {
      return sqlite.prepare(sql).get(...conv(params)) as any;
    },
    async run(sql, params) {
      const r = sqlite.prepare(sql).run(...conv(params));
      return { changes: Number(r.changes) };
    },
    async insert(sql, params) {
      const r = sqlite.prepare(sql).run(...conv(params));
      return Number(r.lastInsertRowid);
    },
  };

  // Serialise transactions: SQLite has a single connection here.
  let chain: Promise<unknown> = Promise.resolve();
  return {
    kind: 'sqlite',
    ...q,
    async exec(sql) {
      sqlite.exec(sql);
    },
    tx<T>(fn: (q: Queryable) => Promise<T>) {
      const next = chain.then(async () => {
        sqlite.exec('BEGIN');
        try {
          const result = await fn(q);
          sqlite.exec('COMMIT');
          return result;
        } catch (err) {
          sqlite.exec('ROLLBACK');
          throw err;
        }
      });
      chain = next.catch(() => {});
      return next;
    },
  };
}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
function schema(kind: 'sqlite' | 'postgres'): string {
  const ID = kind === 'postgres' ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const REAL = kind === 'postgres' ? 'DOUBLE PRECISION' : 'REAL';
  const BLOB = kind === 'postgres' ? 'BYTEA' : 'BLOB';
  const NOW =
    kind === 'postgres'
      ? `(to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))`
      : `(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

  return `
    CREATE TABLE IF NOT EXISTS categories (
      id ${ID},
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      banner_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS collections (
      id ${ID},
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS products (
      id ${ID},
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL UNIQUE,
      category_id INTEGER,
      collection_id INTEGER,
      fabric_type TEXT NOT NULL DEFAULT 'Premium Cotton',
      season TEXT NOT NULL DEFAULT 'All Season',
      occasion TEXT NOT NULL DEFAULT 'Everyday Wear',
      description TEXT NOT NULL DEFAULT '',
      short_description TEXT NOT NULL DEFAULT '',
      price ${REAL} NOT NULL,
      original_price ${REAL},
      discount_percent ${REAL},
      suit_length TEXT NOT NULL DEFAULT '4.5 Meters Unstitched',
      fabric_width TEXT NOT NULL DEFAULT '54-56 Inches (Bara Arz)',
      composition TEXT NOT NULL DEFAULT '',
      weave TEXT NOT NULL DEFAULT '',
      finishing TEXT NOT NULL DEFAULT '',
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      stock_quantity INTEGER NOT NULL DEFAULT 40,
      washing_instructions TEXT NOT NULL DEFAULT '',
      seo_title TEXT,
      seo_description TEXT,
      rating_avg ${REAL} NOT NULL DEFAULT 5,
      review_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${NOW},
      updated_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS product_colors (
      id ${ID},
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color_name TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      in_stock INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id ${ID},
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT 'Fabric View',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      alt_text TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS media (
      id ${ID},
      mime TEXT NOT NULL,
      data ${BLOB} NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS users (
      id ${ID},
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id ${ID},
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_id TEXT NOT NULL UNIQUE,
      device_info TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      is_revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS orders (
      id ${ID},
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_province TEXT NOT NULL,
      shipping_postal_code TEXT NOT NULL DEFAULT '',
      delivery_instructions TEXT NOT NULL DEFAULT '',
      subtotal ${REAL} NOT NULL,
      delivery_charges ${REAL} NOT NULL DEFAULT 0,
      discount_amount ${REAL} NOT NULL DEFAULT 0,
      total_amount ${REAL} NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cod',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      order_status TEXT NOT NULL DEFAULT 'placed',
      tracking_courier TEXT,
      tracking_number TEXT,
      coupon_code TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT ${NOW},
      updated_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id ${ID},
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      product_sku TEXT NOT NULL DEFAULT '',
      fabric_type TEXT NOT NULL DEFAULT '',
      color_name TEXT NOT NULL DEFAULT '',
      color_hex TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price ${REAL} NOT NULL,
      total_price ${REAL} NOT NULL,
      suit_length TEXT NOT NULL DEFAULT '4.5 Meters Unstitched',
      image_url TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id ${ID},
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL DEFAULT 'percentage',
      discount_value ${REAL} NOT NULL,
      min_order_amount ${REAL} NOT NULL DEFAULT 0,
      max_discount ${REAL},
      usage_limit INTEGER NOT NULL DEFAULT 500,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id ${ID},
      product_id INTEGER,
      user_name TEXT NOT NULL,
      user_city TEXT NOT NULL DEFAULT '',
      user_email TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL DEFAULT 5,
      review_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      is_featured INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS homepage_banners (
      id ${ID},
      eyebrow TEXT NOT NULL DEFAULT '',
      heading TEXT NOT NULL DEFAULT '',
      subheading TEXT NOT NULL DEFAULT '',
      features_json TEXT NOT NULL DEFAULT '[]',
      button_text_1 TEXT NOT NULL DEFAULT 'Shop Now',
      button_link_1 TEXT NOT NULL DEFAULT '/shop',
      button_text_2 TEXT NOT NULL DEFAULT '',
      button_link_2 TEXT NOT NULL DEFAULT '',
      desktop_image_url TEXT NOT NULL DEFAULT '',
      mobile_image_url TEXT NOT NULL DEFAULT '',
      badge_text TEXT NOT NULL DEFAULT '',
      desktop_position TEXT NOT NULL DEFAULT '50% 50%',
      mobile_position TEXT NOT NULL DEFAULT '70% 50%',
      desktop_zoom ${REAL} NOT NULL DEFAULT 1,
      mobile_zoom ${REAL} NOT NULL DEFAULT 1,
      overlay_opacity ${REAL} NOT NULL DEFAULT 20,
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS website_settings (
      id INTEGER PRIMARY KEY,
      site_name TEXT NOT NULL DEFAULT 'JUTT BROTHERS',
      tagline TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      customer_service TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      business_hours TEXT NOT NULL DEFAULT '',
      announcement_text TEXT NOT NULL DEFAULT '',
      announcement_enabled INTEGER NOT NULL DEFAULT 1,
      free_delivery_threshold ${REAL} NOT NULL DEFAULT 5000,
      flat_delivery_charge ${REAL} NOT NULL DEFAULT 250,
      bank_details_json TEXT NOT NULL DEFAULT '{}',
      return_policy TEXT NOT NULL DEFAULT '',
      shipping_policy TEXT NOT NULL DEFAULT '',
      privacy_policy TEXT NOT NULL DEFAULT '',
      terms_conditions TEXT NOT NULL DEFAULT '',
      about_story_json TEXT NOT NULL DEFAULT '{}',
      social_links_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS owner_security (
      id INTEGER PRIMARY KEY,
      authorized_email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS owner_lockouts (
      email TEXT PRIMARY KEY,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      updated_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE TABLE IF NOT EXISTS app_secrets (
      name TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_logs (
      id ${ID},
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity_delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      reference_order_id INTEGER,
      performed_by TEXT NOT NULL DEFAULT 'Admin',
      created_at TEXT NOT NULL DEFAULT ${NOW}
    );

    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id);
    CREATE INDEX IF NOT EXISTS idx_product_colors_product ON product_colors(product_id);
  `;
}

// ---------------------------------------------------------------------------
// Seed (runs only on an empty database — never overwrites admin changes)
// ---------------------------------------------------------------------------
export const DEFAULT_HERO_FEATURES = [
  'Premium Quality',
  'Long Lasting Fabric',
  'Ultimate Comfort',
  'Trendy Collection',
];

async function seedIfEmpty(db: Database) {
  const settings = await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM website_settings');
  if (Number(settings?.c) > 0) return;

  await db.tx(async (q) => {
    const categories = [
      ['Premium Cotton', 'cotton'],
      ['Wash & Wear', 'wash-and-wear'],
      ['Pure Boski', 'boski'],
      ['Heritage Khaddar', 'khaddar'],
      ['Luxury Karandi', 'karandi'],
      ['Classic Latha', 'latha'],
      ['Blended Fabrics', 'blended-fabrics'],
      ['Premium Suiting', 'premium-suiting'],
    ];
    for (const [i, [name, slug]] of categories.entries()) {
      await q.run('INSERT INTO categories (name, slug, sort_order) VALUES (?, ?, ?)', [name, slug, i + 1]);
    }
    const collections = [
      ['Summer Collection', 'summer-collection'],
      ['Winter Collection', 'winter-collection'],
      ['Eid & Festive Collection', 'eid-collection'],
      ['Formal & Luxury Collection', 'formal-luxury'],
      ['New Arrivals', 'new-arrivals'],
    ];
    for (const [i, [name, slug]] of collections.entries()) {
      await q.run('INSERT INTO collections (name, slug, sort_order) VALUES (?, ?, ?)', [name, slug, i + 1]);
    }

    const now = nowIso();
    for (const [index, p] of (seedProducts as any[]).entries()) {
      const productId = await q.insert(
        `INSERT INTO products (
          name, slug, sku, category_id, collection_id, fabric_type, season, occasion,
          description, short_description, price, original_price, discount_percent,
          suit_length, fabric_width, composition, weave, finishing,
          is_new_arrival, is_bestseller, is_featured, stock_quantity, washing_instructions,
          rating_avg, review_count, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.name, p.slug, p.sku, p.catId, p.colId, p.fabricType, p.season, p.occasion,
          p.desc, p.shortDesc, p.price, p.origPrice, p.disc,
          p.length, p.width, p.comp, p.weave, p.finishing,
          p.isNew, p.isBest, p.isFeat, p.stock, p.wash,
          5, 0, index + 1, now, now,
        ]
      );
      for (const c of p.colors) {
        await q.run('INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, ?, ?, 1)', [
          productId, c.name, c.hex,
        ]);
      }
      for (const [i, img] of p.images.entries()) {
        await q.run(
          'INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)',
          [productId, img.url, img.label, i === 0 ? 1 : 0, i]
        );
      }
    }

    await q.run(
      `INSERT INTO homepage_banners (
        eyebrow, heading, subheading, features_json, button_text_1, button_link_1,
        desktop_image_url, mobile_image_url, desktop_position, mobile_position, overlay_opacity,
        is_primary, sort_order, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1)`,
      [
        'PREMIUM PAKISTANI FABRICS',
        'Style with\nPremium Fabrics',
        'Boski • Cotton • Wash & Wear • and More...',
        JSON.stringify(DEFAULT_HERO_FEATURES),
        'Shop Now',
        '/shop',
        '/assets/hero/jb-hero-model.jpg',
        '/assets/hero/jb-hero-model.jpg',
        '50% 50%',
        '72% 50%',
        15,
      ]
    );

    await q.run(
      `INSERT INTO website_settings (
        id, site_name, tagline, phone, whatsapp, customer_service, email, address, business_hours,
        announcement_text, announcement_enabled, free_delivery_threshold, flat_delivery_charge,
        bank_details_json, return_policy, shipping_policy, privacy_policy, terms_conditions,
        about_story_json, social_links_json, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 5000, 250, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'JUTT BROTHERS',
        "Premium Men's Unstitched Fabric & Luxury Textile Collection",
        '+92 300 8472911',
        '+92 300 8472911',
        '+92 300 8472911',
        'concierge@juttbrothers.com',
        'JB Textile Flagship, M.M. Alam Road, Gulberg III, Lahore, Pakistan',
        'Mon – Sat, 10:00 AM – 9:00 PM',
        'Complimentary Nationwide Delivery on Orders Above Rs. 5,000',
        JSON.stringify({
          bankName: 'Meezan Bank Limited',
          accountTitle: 'JUTT BROTHERS TEXTILES (PVT) LTD',
          accountNumber: '02840105928172',
          iban: 'PK84MEZN0002840105928172',
          branchCode: '0284',
        }),
        'We offer a 7-day hassle-free exchange and return policy for uncut, original unstitched fabrics with all labels intact.',
        'Orders are dispatched within 24-48 hours. Delivery takes 2-3 business days across Pakistan. Free delivery on orders above Rs. 5,000.',
        'Your personal information is protected and never sold or shared.',
        'All fabric lengths are standardized at 4.5 Meters (Bara Arz 54-56 Inches) unless labeled otherwise.',
        JSON.stringify({
          heroHeading: 'THE ART OF FINE FABRIC',
          heroSubtitle: 'Craftsmanship, Heritage, and Uncompromising Purity in Every Yarn.',
          content:
            'Founded on a deep reverence for classical subcontinental menswear, JUTT BROTHERS curates the finest natural fibers for the modern gentleman.',
          heritageYear: '1994',
          values: [],
        }),
        JSON.stringify({ instagram: '', facebook: '', tiktok: '', youtube: '' }),
        now,
      ]
    );

    const coupons: Array<[string, string, number, number, number, number]> = [
      ['WELCOME10', 'percentage', 10, 3000, 2000, 1000],
      ['EID500', 'fixed', 500, 5000, 500, 500],
    ];
    for (const c of coupons) {
      await q.run(
        `INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, usage_limit, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        c
      );
    }

    // Initial administrator. Change the password from Admin → Store Settings after first login.
    const ownerEmail = (process.env.OWNER_EMAIL || 'asimj1234567@gmail.com').trim().toLowerCase();
    const ownerHash =
      process.env.OWNER_VERIFICATION_PASSWORD_HASH?.trim() ||
      bcrypt.hashSync(process.env.OWNER_VERIFICATION_PASSWORD?.trim() || '99629962', 12);
    await q.run(
      'INSERT INTO owner_security (id, authorized_email, password_hash, updated_at) VALUES (1, ?, ?, ?)',
      [ownerEmail, ownerHash, now]
    );
    await q.run(
      `INSERT INTO users (name, email, phone, password_hash, role) VALUES ('JUTT BROTHERS Administrator', ?, '', ?, 'owner')`,
      [ownerEmail, ownerHash]
    );
  });
}

/** Adds columns introduced after a database was first created. Safe to run on every start. */
async function migrate(db: Database) {
  const addColumn = async (table: string, column: string, definition: string) => {
    if (db.kind === 'postgres') {
      await db.exec(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column} ${definition}`);
      return;
    }
    const cols = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  };
  await addColumn('reviews', 'image_url', "TEXT NOT NULL DEFAULT ''");
}

// ---------------------------------------------------------------------------
// Singleton
// ---------------------------------------------------------------------------
let dbPromise: Promise<Database> | null = null;

export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const url = databaseUrl();
      if (!url && IS_SERVERLESS) {
        throw new Error(
          'DATABASE_URL is not configured. Add a Postgres connection string in Vercel → Settings → Environment Variables so orders, products and settings are saved permanently.'
        );
      }
      const db = url ? await createPostgres(url) : await createSqlite();
      await db.exec(schema(db.kind));
      await migrate(db);
      await seedIfEmpty(db);
      return db;
    })();
    dbPromise.catch(() => {
      dbPromise = null; // allow retry on next request
    });
  }
  return dbPromise;
}

/** Persistent secret (e.g. JWT signing key) shared by every server instance. */
export async function getPersistentSecret(name: string): Promise<string> {
  const db = await getDb();
  const row = await db.get<{ value: string }>('SELECT value FROM app_secrets WHERE name = ?', [name]);
  if (row?.value) return row.value;
  const value = crypto.randomBytes(48).toString('hex');
  await db.run('INSERT INTO app_secrets (name, value) VALUES (?, ?) ON CONFLICT (name) DO NOTHING', [name, value]);
  const saved = await db.get<{ value: string }>('SELECT value FROM app_secrets WHERE name = ?', [name]);
  return saved?.value || value;
}
