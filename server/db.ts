import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'jutt-brothers-data')
  : path.resolve(process.cwd(), 'data');

const customDbPath = process.env.JB_DB_PATH?.trim();
if (customDbPath) {
  const customDir = path.dirname(customDbPath);
  if (!fs.existsSync(customDir)) {
    fs.mkdirSync(customDir, { recursive: true });
  }
} else if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = customDbPath || path.join(DATA_DIR, 'jutt_brothers.sqlite');
export const db = new DatabaseSync(DB_PATH);

try {
  db.exec('PRAGMA journal_mode = WAL;');
} catch {
  // Ignore WAL pragma errors on ephemeral filesystems
}
db.exec('PRAGMA foreign_keys = ON;');

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN TRANSACTION;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      banner_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL UNIQUE,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      collection_id INTEGER REFERENCES collections(id),
      fabric_type TEXT NOT NULL,
      season TEXT NOT NULL,
      occasion TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      short_description TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL,
      original_price REAL,
      discount_percent REAL,
      suit_length TEXT NOT NULL DEFAULT '4.5 Meters Unstitched',
      fabric_width TEXT NOT NULL DEFAULT '54-56 Inches (Bara Arz)',
      composition TEXT NOT NULL DEFAULT '',
      weave TEXT NOT NULL DEFAULT '',
      finishing TEXT NOT NULL DEFAULT '',
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      stock_quantity INTEGER NOT NULL DEFAULT 40,
      washing_instructions TEXT NOT NULL DEFAULT '',
      seo_title TEXT,
      seo_description TEXT,
      rating_avg REAL NOT NULL DEFAULT 4.9,
      review_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_colors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color_name TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      in_stock INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT 'Fabric View',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      alt_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_id TEXT NOT NULL UNIQUE,
      device_info TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      is_revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id),
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_province TEXT NOT NULL,
      shipping_postal_code TEXT NOT NULL DEFAULT '',
      delivery_instructions TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL,
      delivery_charges REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cod',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      order_status TEXT NOT NULL DEFAULT 'placed',
      tracking_courier TEXT,
      tracking_number TEXT,
      coupon_code TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id),
      product_name TEXT NOT NULL,
      product_sku TEXT NOT NULL,
      fabric_type TEXT NOT NULL,
      color_name TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      suit_length TEXT NOT NULL DEFAULT '4.5 Meters Unstitched',
      image_url TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL DEFAULT 'percentage',
      discount_value REAL NOT NULL,
      min_order_amount REAL NOT NULL DEFAULT 0,
      max_discount REAL,
      usage_limit INTEGER NOT NULL DEFAULT 500,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_name TEXT NOT NULL,
      user_city TEXT NOT NULL DEFAULT 'Lahore',
      user_email TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL DEFAULT 5,
      review_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      guest_token TEXT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS homepage_banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eyebrow TEXT NOT NULL DEFAULT '',
      heading TEXT NOT NULL,
      subheading TEXT NOT NULL DEFAULT '',
      button_text_1 TEXT NOT NULL DEFAULT 'Explore Collection',
      button_link_1 TEXT NOT NULL DEFAULT '/shop',
      button_text_2 TEXT NOT NULL DEFAULT 'Shop Now',
      button_link_2 TEXT NOT NULL DEFAULT '/shop?category=cotton',
      desktop_image_url TEXT NOT NULL,
      mobile_image_url TEXT NOT NULL,
      badge_text TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_settings (
      id INTEGER PRIMARY KEY,
      site_name TEXT NOT NULL DEFAULT 'JUTT BROTHERS',
      tagline TEXT NOT NULL DEFAULT 'Premium Men''s Unstitched Fabric & Luxury Textile Collection',
      phone TEXT NOT NULL DEFAULT '+92 300 8472911',
      whatsapp TEXT NOT NULL DEFAULT '+92 300 8472911',
      email TEXT NOT NULL DEFAULT 'concierge@juttbrothers.com',
      address TEXT NOT NULL DEFAULT 'JB Luxury Textile House, M.M. Alam Road, Gulberg III, Lahore, Pakistan',
      announcement_text TEXT NOT NULL DEFAULT 'Complimentary Nationwide Delivery on Orders Above Rs. 5,000 | New Eid & Summer Luxury Collections Live',
      announcement_enabled INTEGER NOT NULL DEFAULT 1,
      free_delivery_threshold REAL NOT NULL DEFAULT 5000,
      flat_delivery_charge REAL NOT NULL DEFAULT 250,
      bank_details_json TEXT NOT NULL DEFAULT '{}',
      return_policy TEXT NOT NULL DEFAULT '',
      shipping_policy TEXT NOT NULL DEFAULT '',
      privacy_policy TEXT NOT NULL DEFAULT '',
      terms_conditions TEXT NOT NULL DEFAULT '',
      about_story_json TEXT NOT NULL DEFAULT '{}',
      social_links_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS owner_security (
      id INTEGER PRIMARY KEY,
      authorized_email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inventory_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity_delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      reference_order_id INTEGER,
      performed_by TEXT NOT NULL DEFAULT 'Admin',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const bannerColumns = db.prepare('PRAGMA table_info(homepage_banners)').all() as Array<{ name: string }>;
  const bannerColumnNames = new Set(bannerColumns.map((column) => column.name));
  const bannerColumnsToAdd = [
    ['desktop_position', "TEXT NOT NULL DEFAULT '50% 50%'"],
    ['mobile_position', "TEXT NOT NULL DEFAULT '50% 50%'"],
    ['desktop_zoom', 'REAL NOT NULL DEFAULT 1'],
    ['mobile_zoom', 'REAL NOT NULL DEFAULT 1'],
    ['overlay_opacity', 'REAL NOT NULL DEFAULT 35'],
  ] as const;
  for (const [name, definition] of bannerColumnsToAdd) {
    if (!bannerColumnNames.has(name)) {
      db.exec(`ALTER TABLE homepage_banners ADD COLUMN ${name} ${definition}`);
    }
  }

  const settingsColumns = db.prepare('PRAGMA table_info(website_settings)').all() as Array<{ name: string }>;
  if (!settingsColumns.some((column) => column.name === 'customer_service')) {
    db.exec("ALTER TABLE website_settings ADD COLUMN customer_service TEXT NOT NULL DEFAULT ''");
  }

  seedInitialData();
}

export function seedDatabase(_force = false) {
  seedInitialData();
}

export function seedInitialData() {
  const catCount = db.prepare(`SELECT COUNT(*) as count FROM categories`).get() as { count: number };
  if (catCount.count > 0) {
    if (IS_SERVERLESS) {
      db.prepare(`UPDATE homepage_banners SET desktop_image_url='/assets/fabrics/jb_fabric_boski.jpg', mobile_image_url='/assets/fabrics/jb_fabric_boski.jpg' WHERE heading='THE ROYAL BOSKI LEGACY'`).run();
      db.prepare(`UPDATE homepage_banners SET desktop_image_url='/assets/fabrics/jb_fabric_washwear.jpg', mobile_image_url='/assets/fabrics/jb_fabric_washwear.jpg' WHERE heading='FEATHERLIGHT EGYPTIAN COTTONS'`).run();
      db.prepare(`UPDATE homepage_banners SET desktop_image_url='/assets/fabrics/jb_hero_banner.jpg', mobile_image_url='/assets/fabrics/jb_hero_banner.jpg', heading='Style with\nPremium Fabrics', subheading='Boski • Cotton • Wash & Wear • and More...', eyebrow='PREMIUM PAKISTANI FABRICS', button_text_1='Shop Now', button_link_1='/shop' WHERE heading='ELEGANCE IN EVERY THREAD'`).run();
    }
    return;
  }

  withTransaction(() => {
    // 1. Categories
    const categoriesData = [
      {
        name: 'Premium Cotton',
        slug: 'cotton',
        desc: '100% Giza Egyptian and Pima long-staple cottons with breathable, featherlight weaves.',
        img: '/assets/fabrics/jb_fabric_cotton.jpg',
        banner: '/assets/fabrics/jb_fabric_cotton.jpg',
        sort: 1,
      },
      {
        name: 'Wash & Wear',
        slug: 'wash-and-wear',
        desc: 'Wrinkle-resistant luxury micro-modal fabric engineered for crisp drape and daily elegance.',
        img: '/assets/fabrics/jb_fabric_washwear.jpg',
        banner: '/assets/fabrics/jb_fabric_washwear.jpg',
        sort: 2,
      },
      {
        name: 'Pure Boski',
        slug: 'boski',
        desc: 'Authentic 6-Pound, 8-Pound, and 10-Pound pure spun silk Boski with unmatched royal sheen.',
        img: '/assets/fabrics/jb_fabric_boski.jpg',
        banner: '/assets/fabrics/jb_fabric_boski.jpg',
        sort: 3,
      },
      {
        name: 'Heritage Khaddar',
        slug: 'khaddar',
        desc: 'Traditional handspun Kamalia & Swati winter khaddar crafted with authentic rustic charm.',
        img: '/assets/fabrics/jb_fabric_khaddar.jpg',
        banner: '/assets/fabrics/jb_fabric_khaddar.jpg',
        sort: 4,
      },
      {
        name: 'Luxury Karandi',
        slug: 'karandi',
        desc: 'Opulent raw-silk textured Karandi suits for cold evenings, formal gatherings, and festive weddings.',
        img: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=80',
        banner: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1600&q=80',
        sort: 5,
      },
      {
        name: 'Classic Latha',
        slug: 'latha',
        desc: 'Pasha & Egyptian standard 7000-count stiff-finish and soft-finish pure white lathas.',
        img: 'https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?auto=format&fit=crop&w=800&q=80',
        banner: 'https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?auto=format&fit=crop&w=1600&q=80',
        sort: 6,
      },
      {
        name: 'Blended Fabrics',
        slug: 'blended-fabrics',
        desc: 'Cotton-viscose and silk-poly harmonious blends balancing four-season comfort and crisp structure.',
        img: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80',
        banner: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1600&q=80',
        sort: 7,
      },
      {
        name: 'Premium Suiting',
        slug: 'premium-suiting',
        desc: 'Tropical fine wools and luxury worsted suiting fabrics tailored for waistcoats, sherwanis, and blazers.',
        img: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
        banner: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=80',
        sort: 8,
      },
    ];

    const catStmt = db.prepare(
      `INSERT INTO categories (name, slug, description, image_url, banner_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const c of categoriesData) {
      catStmt.run(c.name, c.slug, c.desc, c.img, c.banner, c.sort);
    }

    // 2. Collections
    const collectionsData = [
      {
        name: 'Summer Collection',
        slug: 'summer-collection',
        desc: 'Ultra-light, sweat-wicking fine Egyptian cottons and tropical wash & wears tailored for summer heat.',
        img: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80',
        sort: 1,
      },
      {
        name: 'Winter Collection',
        slug: 'winter-collection',
        desc: 'Cozy Swati Khaddars, heavy-weight Karandis, and pure tropical wool blends for cool weather.',
        img: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=800&q=80',
        sort: 2,
      },
      {
        name: 'Eid & Festive Collection',
        slug: 'eid-collection',
        desc: 'Royal pure silk Boskis, lustrous Karandis, and gold-label jacquard unstitched suitings.',
        img: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
        sort: 3,
      },
      {
        name: 'Formal & Luxury Collection',
        slug: 'formal-luxury',
        desc: 'Executive bespoke unstitched fabrics designed for boardroom presence and grand ceremonies.',
        img: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
        sort: 4,
      },
      {
        name: 'New Arrivals',
        slug: 'new-arrivals',
        desc: 'The latest weaves, finishes, and seasonal color palettes hot off the Jutt Brothers looms.',
        img: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80',
        sort: 5,
      },
    ];

    const colStmt = db.prepare(
      `INSERT INTO collections (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)`
    );
    for (const cl of collectionsData) {
      colStmt.run(cl.name, cl.slug, cl.desc, cl.img, cl.sort);
    }

    // 3. 20 Realistic Luxury Unstitched Fabric Products
    const productsData = [
      {
        name: 'Imperial Egyptian Giza Cotton',
        slug: 'imperial-egyptian-giza-cotton',
        sku: 'JB-COT-001',
        catId: 1,
        colId: 1,
        fabricType: 'Premium Cotton',
        season: 'Summer',
        occasion: 'Formal & Luxury',
        desc: 'Woven exclusively from certified 100% Extra-Long Staple Egyptian Giza 88 cotton fibers. Possesses a silk-like featherweight handfeel, high tensile yarn strength, and natural micro-cooling breathability.',
        shortDesc: '100% Giza Egyptian Cotton unstitched suit with subtle sheen and liquid-soft finish.',
        price: 6850,
        origPrice: 7950,
        disc: 14,
        length: '4.5 Meters Unstitched',
        width: '54 Inches (Bara Arz)',
        comp: '100% Extra-Long Staple Egyptian Giza Cotton',
        weave: 'Compact Fine Satin-Weave',
        finishing: 'Liquid-Ammonia Ultra Soft Finish',
        isNew: 1,
        isBest: 1,
        isFeat: 1,
        stock: 65,
        wash: 'Pre-shrink in cold water for 60 minutes prior to tailoring. Mild detergent, line dry in shade.',
        colors: [
          { name: 'Crisp White', hex: '#FFFFFF' },
          { name: 'Warm Cream', hex: '#F9F5EA' },
          { name: 'Midnight Navy', hex: '#16233B' },
          { name: 'Charcoal Grey', hex: '#373A3C' },
          { name: 'Camel Tan', hex: '#C29B68' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Model Gallery', primary: 0, sort: 4 },
          { url: 'https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=1000&q=80', label: 'Details', primary: 0, sort: 5 },
        ],
      },
      {
        name: 'Signature 8-Pound Pure Silk Boski',
        slug: 'signature-8-pound-pure-silk-boski',
        sku: 'JB-BOS-002',
        catId: 3,
        colId: 3,
        fabricType: 'Boski',
        season: 'All Season',
        occasion: 'Wedding & Groom',
        desc: 'The pinnacle of Pakistani festive elegance. Pure Mulberry Silk spun at a genuine 8-pound density. Unrolls with a cascading heavy fall, iconic off-white buttery hue, and peerless traditional drape.',
        shortDesc: 'Original authentic 8-Pound pure spun silk Boski with gold selvedge mark.',
        price: 18500,
        origPrice: 21000,
        disc: 12,
        length: '4.5 Meters Unstitched (Single Suit Pack)',
        width: '54 Inches',
        comp: '100% Pure Mulberry Spun Silk',
        weave: 'Traditional Boski Plain Weave',
        finishing: 'Natural Silk Glow, Chemical-Free',
        isNew: 1,
        isBest: 1,
        isFeat: 1,
        stock: 35,
        wash: 'Dry clean only. Store in breathable muslin cotton garment bag away from dampness.',
        colors: [
          { name: 'Traditional Off-White', hex: '#FDFCF7' },
          { name: 'Ivory Cream', hex: '#F6F0DF' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=1000&q=80', label: 'Model Gallery', primary: 0, sort: 4 },
        ],
      },
      {
        name: 'Royal Classic Wrinkle-Free Wash & Wear',
        slug: 'royal-classic-wrinkle-free-wash-and-wear',
        sku: 'JB-WNW-003',
        catId: 2,
        colId: 1,
        fabricType: 'Wash & Wear',
        season: 'All Season',
        occasion: 'Everyday Wear',
        desc: 'High-density micro-filament fibers woven with heat-set recovery technology. Stays crisp throughout a 14-hour workday without creases. Smooth to the touch with a fluid, masculine fall.',
        shortDesc: 'Resilient wrinkle-free Wash & Wear suited for daily wear and formal office kurtas.',
        price: 4950,
        origPrice: 5800,
        disc: 15,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '70% Micro-Filament, 30% Modal Viscose',
        weave: 'Subtle Dobby Herringbone',
        finishing: 'Liquid Peach Skin Finish',
        isNew: 0,
        isBest: 1,
        isFeat: 1,
        stock: 90,
        wash: 'Machine wash delicate or hand wash. Iron at medium setting with steam. No bleaching.',
        colors: [
          { name: 'Jet Black', hex: '#111111' },
          { name: 'Royal Navy', hex: '#1C2C4A' },
          { name: 'Steel Slate', hex: '#58626C' },
          { name: 'Forest Green', hex: '#1F382C' },
          { name: 'Pure White', hex: '#FFFFFF' },
          { name: 'Muted Khaki', hex: '#A39882' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1586078130702-d208859b6223?auto=format&fit=crop&w=1000&q=80', label: 'Details', primary: 0, sort: 4 },
        ],
      },
      {
        name: 'Heritage Swati Handspun Khaddar',
        slug: 'heritage-swati-handspun-khaddar',
        sku: 'JB-KHD-004',
        catId: 4,
        colId: 2,
        fabricType: 'Khaddar',
        season: 'Winter',
        occasion: 'Everyday Wear',
        desc: 'Traditional textured handloom winter Khaddar spun in the foothills of Swat Valley. Organic coarse cotton threads provide unmatched insulation and authentic heritage charm.',
        shortDesc: 'Heavy-weight authentic handspun winter khaddar with rich artisanal texture.',
        price: 5200,
        origPrice: 6200,
        disc: 16,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Pure Raw Handspun Cotton',
        weave: 'Coarse Khaddar Plain Loom',
        finishing: 'Naturally Washed Rustic Hand',
        isNew: 0,
        isBest: 1,
        isFeat: 1,
        stock: 50,
        wash: 'Soak in lukewarm salt water prior to cutting. Hand wash separately; color may bleed slightly on first wash.',
        colors: [
          { name: 'Earth Brown', hex: '#5D4037' },
          { name: 'Mustard Amber', hex: '#B8860B' },
          { name: 'Charcoal Black', hex: '#262626' },
          { name: 'Rustic Olive', hex: '#4B5320' },
          { name: 'Natural Sand', hex: '#C2B280' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Details', primary: 0, sort: 4 },
        ],
      },
      {
        name: 'Luxury Kohinoor Raw-Silk Karandi',
        slug: 'luxury-kohinoor-raw-silk-karandi',
        sku: 'JB-KRN-005',
        catId: 5,
        colId: 2,
        fabricType: 'Karandi',
        season: 'Winter',
        occasion: 'Formal & Luxury',
        desc: 'Intertwined with pure raw silk slub threads and mercerized combed yarns. Creates a multidimensional luster that shines brilliantly under evening chandeliers.',
        shortDesc: 'Opulent Raw Silk Karandi with characteristic slub texture and structured body.',
        price: 8900,
        origPrice: 10500,
        disc: 15,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '60% Raw Silk Slub, 40% Long-Staple Combed Cotton',
        weave: 'Textured Slub Weave',
        finishing: 'Lustrous Glaze Finish',
        isNew: 1,
        isBest: 0,
        isFeat: 1,
        stock: 45,
        wash: 'Dry clean recommended. Low temperature steam pressing inside out.',
        colors: [
          { name: 'Deep Burgundy', hex: '#581825' },
          { name: 'Emerald Green', hex: '#0F4D32' },
          { name: 'Royal Sapphire', hex: '#183863' },
          { name: 'Raw Ivory', hex: '#F4EEDA' },
          { name: 'Midnight Charcoal', hex: '#212529' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Details', primary: 0, sort: 4 },
        ],
      },
      {
        name: 'Crown 7000 Egyptian Crisp Latha',
        slug: 'crown-7000-egyptian-crisp-latha',
        sku: 'JB-LTH-006',
        catId: 6,
        colId: 1,
        fabricType: 'Latha',
        season: 'All Season',
        occasion: 'Eid & Festive',
        desc: 'The iconic Pakistani white latha made from 70/1 high-count Egyptian yarn. Features an immaculate stiff-finish kalaf hand that holds sharp pleats for traditional shalwars.',
        shortDesc: 'Crisp stiff-finish pure white latha for timeless traditional Pakistani tailoring.',
        price: 5400,
        origPrice: 6000,
        disc: 10,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Pure Long-Staple Egyptian Cotton',
        weave: 'High-Density 7000 Fine Plain Weave',
        finishing: 'Permanent Crisp Kalaf Finish',
        isNew: 0,
        isBest: 1,
        isFeat: 0,
        stock: 80,
        wash: 'Pre-shrink thoroughly in starch-friendly cold water. Hang dry evenly.',
        colors: [
          { name: 'Bright Pure White', hex: '#FFFFFF' },
          { name: 'Pearl Off-White', hex: '#FAF9F6' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1586078130702-d208859b6223?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Executive Italian Tropical Wool Suiting',
        slug: 'executive-italian-tropical-wool-suiting',
        sku: 'JB-SUT-007',
        catId: 8,
        colId: 4,
        fabricType: 'Premium Suiting',
        season: 'All Season',
        occasion: 'Formal & Luxury',
        desc: 'Super 120s lightweight tropical worsted wool imported from Biella mills. Natural temperature regulation, clean drape, and luxurious recovery for Prince Coats, waistcoats, and formal suits.',
        shortDesc: 'Super 120s Worsted tropical wool fabric for custom waistcoats, sherwanis & blazers.',
        price: 12500,
        origPrice: 14500,
        disc: 14,
        length: '4.0 Meters Unstitched (Suit Cut) or 2.5m Waistcoat',
        width: '58 Inches (Double Arz)',
        comp: '90% Super 120s Fine Wool, 10% Cashmere Micro-Poly',
        weave: 'Micro-Twill Worsted Weave',
        finishing: 'Matte Luster Nano-Stain Repellent',
        isNew: 1,
        isBest: 0,
        isFeat: 1,
        stock: 30,
        wash: 'Professional dry clean only. Steam press.',
        colors: [
          { name: 'Midnight Blue', hex: '#131A26' },
          { name: 'Charcoal Pinstripe', hex: '#2C3038' },
          { name: 'Ash Grey', hex: '#737B84' },
          { name: 'Espresso Brown', hex: '#3B2F2F' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Gulberg Silk-Blend Jacquard Kurta Fabric',
        slug: 'gulberg-silk-blend-jacquard-kurta-fabric',
        sku: 'JB-BLD-008',
        catId: 7,
        colId: 3,
        fabricType: 'Blended Fabrics',
        season: 'All Season',
        occasion: 'Eid & Festive',
        desc: 'Subtle self-tone floral micro-jacquard weave crafted from combed cotton and raw silk yarn. Catching the light with soft dimensionality, perfect for Jummah, Eid, and Mehndi ceremonies.',
        shortDesc: 'Self-patterned luxury jacquard unstitched fabric with elegant tone-on-tone motif.',
        price: 5800,
        origPrice: 6900,
        disc: 16,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '65% Combed Cotton, 35% Silk-Luster Viscose',
        weave: 'Tone-on-Tone Jacquard Loom',
        finishing: 'Silken Soft Luster',
        isNew: 1,
        isBest: 1,
        isFeat: 1,
        stock: 55,
        wash: 'Gentle hand wash in cold water or dry clean. Iron on reverse.',
        colors: [
          { name: 'Ivory Gold', hex: '#EEE8D5' },
          { name: 'Soft Mint', hex: '#D1E8E2' },
          { name: 'Blush Rosewood', hex: '#CDB4DB' },
          { name: 'Sky Ice', hex: '#D0E1FD' },
          { name: 'Midnight Onyx', hex: '#1C1C1E' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Details', primary: 0, sort: 4 },
        ],
      },
      {
        name: 'Sultan Ultra-Fine Supima Summer Cotton',
        slug: 'sultan-ultra-fine-supima-summer-cotton',
        sku: 'JB-COT-009',
        catId: 1,
        colId: 1,
        fabricType: 'Premium Cotton',
        season: 'Summer',
        occasion: 'Everyday Wear',
        desc: 'American Supima extra-long cotton fibers treated with double-mercerization. Offers rich color depth that never fades in sun, coupled with a featherweight weave that feels like second skin.',
        shortDesc: 'Double-mercerized Supima cotton with zero transparency and featherlight comfort.',
        price: 6400,
        origPrice: 7200,
        disc: 11,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Certified American Supima Cotton',
        weave: 'Fine Poplin Sateen',
        finishing: 'Double Mercerized Silicon Glaze',
        isNew: 1,
        isBest: 0,
        isFeat: 0,
        stock: 75,
        wash: 'Normal wash. Starch according to personal preference (holds both soft & stiff finishes).',
        colors: [
          { name: 'Sky Blue', hex: '#B0C4DE' },
          { name: 'Dove Grey', hex: '#D3D3D3' },
          { name: 'Desert Khaki', hex: '#C3B091' },
          { name: 'Slate Teal', hex: '#4E6E78' },
          { name: 'Optic White', hex: '#FFFFFF' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Elite Heavy Swati Wool-Touch Khaddar',
        slug: 'elite-heavy-swati-wool-touch-khaddar',
        sku: 'JB-KHD-010',
        catId: 4,
        colId: 2,
        fabricType: 'Khaddar',
        season: 'Winter',
        occasion: 'Everyday Wear',
        desc: 'Thick count double-twisted warp threads providing dense heat retention for freezing Northern winters. Has an earthy textured surface that softens luxuriously with every wash.',
        shortDesc: 'Dense double-twisted winter khaddar with genuine wool-touch warmth.',
        price: 5600,
        origPrice: 6500,
        disc: 14,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Heavy Combed Khaddar Yarn',
        weave: 'Coarse Double-Warp Weave',
        finishing: 'Brushed Wool Touch Finish',
        isNew: 0,
        isBest: 0,
        isFeat: 1,
        stock: 40,
        wash: 'Pre-wash required. Warm water with wool detergent. Flat dry.',
        colors: [
          { name: 'Dark Chocolate', hex: '#3D2817' },
          { name: 'Gunmetal Charcoal', hex: '#2A2C2E' },
          { name: 'Deep Camel', hex: '#B28A5B' },
          { name: 'Spruce Green', hex: '#243C2E' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Koh-i-Noor 10-Pound Heirloom Boski',
        slug: 'koh-i-noor-10-pound-heirloom-boski',
        sku: 'JB-BOS-011',
        catId: 3,
        colId: 3,
        fabricType: 'Boski',
        season: 'All Season',
        occasion: 'Wedding & Groom',
        desc: 'The heaviest authentic silk Boski in our vault. Weighing a full 10-pounds per 8-piece roll, this heirloom textile falls with unmatched royal gravity and rich creamy luminescence.',
        shortDesc: 'The ultimate 10-Pound pure spun silk Boski for grooms and distinguished ceremonies.',
        price: 24500,
        origPrice: 28000,
        disc: 12,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Supreme Grade Spun Silk',
        weave: 'Dense Boski Heritage Weave',
        finishing: 'Heirloom Soft Glaze',
        isNew: 1,
        isBest: 1,
        isFeat: 1,
        stock: 20,
        wash: 'Strictly dry clean only. Steam gently.',
        colors: [
          { name: 'Royal Ivory Cream', hex: '#FDFBF0' },
          { name: 'Natural Warm Boski', hex: '#F7F2E2' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Details', primary: 0, sort: 4 },
        ],
      },
      {
        name: 'Monarch Cashmere-Blend Winter Karandi',
        slug: 'monarch-cashmere-blend-winter-karandi',
        sku: 'JB-KRN-012',
        catId: 5,
        colId: 2,
        fabricType: 'Karandi',
        season: 'Winter',
        occasion: 'Formal & Luxury',
        desc: 'Blended with delicate cashmere fibers and natural raw silk, this suit offers a sublime cloud-soft interior feel while retaining the sharp formal silhouette of classic Pakistani Karandi.',
        shortDesc: 'Cashmere-infused silk Karandi offering supreme insulating warmth and regal drape.',
        price: 9800,
        origPrice: 11500,
        disc: 15,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '50% Raw Silk, 30% Fine Cashmere Wool, 20% Combed Cotton',
        weave: 'Dimensional Karandi Twill',
        finishing: 'Cashmere Soft Touch',
        isNew: 1,
        isBest: 0,
        isFeat: 1,
        stock: 35,
        wash: 'Dry clean only. Store with cedar balls.',
        colors: [
          { name: 'Royal Plum', hex: '#4A2534' },
          { name: 'Smoky Grey', hex: '#4E535B' },
          { name: 'Oatmeal Beige', hex: '#D8CCA3' },
          { name: 'Midnight Blue', hex: '#152238' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Al-Karam Superfine Micro-Modal Wash & Wear',
        slug: 'al-karam-superfine-micro-modal-wash-and-wear',
        sku: 'JB-WNW-013',
        catId: 2,
        colId: 1,
        fabricType: 'Wash & Wear',
        season: 'Summer',
        occasion: 'Everyday Wear',
        desc: 'Silken touch micro-modal yarn engineered for sultry summer afternoons. High air-permeability keeps the skin cool, and instant crease-recovery keeps your outfit sharp from morning to evening.',
        shortDesc: 'Featherlight summer wash & wear with fluid motion and cooling micro-channels.',
        price: 4750,
        origPrice: 5500,
        disc: 14,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '60% Micro-Modal, 40% High-Tenacity Poly',
        weave: 'Feather-Twill Air Weave',
        finishing: 'Silky Soft Hand',
        isNew: 0,
        isBest: 1,
        isFeat: 0,
        stock: 95,
        wash: 'Easy home wash. Dries quickly, minimal ironing required.',
        colors: [
          { name: 'Powder Blue', hex: '#C6D9E8' },
          { name: 'Sage Green', hex: '#B2C2B0' },
          { name: 'Pecan Brown', hex: '#8E6F54' },
          { name: 'Off-White', hex: '#F9F8F3' },
          { name: 'Dark Indigo', hex: '#1B2A4A' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Heritage Silk-Finish Kamalia Khaddar',
        slug: 'heritage-silk-finish-kamalia-khaddar',
        sku: 'JB-KHD-014',
        catId: 4,
        colId: 2,
        fabricType: 'Khaddar',
        season: 'Winter',
        occasion: 'Formal & Luxury',
        desc: 'Kamalia khaddar treated with an exclusive silk-luster calender process. Merges the robust rustic warmth of pure cotton khaddar with the sophisticated sheen of a formal suit.',
        shortDesc: 'Calender-glazed Kamalia Khaddar bridging rustic heritage and evening formality.',
        price: 5900,
        origPrice: 6800,
        disc: 13,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Premium Kamalia Cotton Yarn',
        weave: 'Tight Handloom Cross-Weave',
        finishing: 'Luster Glaze Calender',
        isNew: 1,
        isBest: 0,
        isFeat: 0,
        stock: 60,
        wash: 'Cold soak recommended. Wash with like colors.',
        colors: [
          { name: 'Olive Bronze', hex: '#5E5D3B' },
          { name: 'Walnut Brown', hex: '#483526' },
          { name: 'Midnight Teal', hex: '#1D3B3E' },
          { name: 'Steel Grey', hex: '#545E67' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Governor Pinstripe Luxury Suiting',
        slug: 'governor-pinstripe-luxury-suiting',
        sku: 'JB-SUT-015',
        catId: 8,
        colId: 4,
        fabricType: 'Premium Suiting',
        season: 'All Season',
        occasion: 'Office Wear',
        desc: 'Subtle micro-chalk pinstripe woven on Swiss looms. Sharp British-draped suiting cloth designed for commanding bespoke two-piece and three-piece business suits.',
        shortDesc: 'Superfine micro-stripe suiting fabric with sharp crease retention.',
        price: 11500,
        origPrice: 13500,
        disc: 15,
        length: '4.0 Meters Unstitched',
        width: '58 Inches',
        comp: '85% Worsted Merino Wool, 15% Poly-Silk Blend',
        weave: 'Fine Chalk Pinstripe Weave',
        finishing: 'Matte Executive Finish',
        isNew: 0,
        isBest: 0,
        isFeat: 1,
        stock: 25,
        wash: 'Dry clean only.',
        colors: [
          { name: 'Navy with Chalk Stripe', hex: '#1A2536' },
          { name: 'Charcoal with Silver Stripe', hex: '#31353D' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
        ],
      },
      {
        name: 'Pasha Royal Shadow-Stripe Cotton',
        slug: 'pasha-royal-shadow-stripe-cotton',
        sku: 'JB-COT-016',
        catId: 1,
        colId: 3,
        fabricType: 'Premium Cotton',
        season: 'Summer',
        occasion: 'Eid & Festive',
        desc: 'Delicate tone-on-tone self shadow stripes created through variable yarn tension. Breathes with summer breezes while maintaining an undeniably aristocratic appearance.',
        shortDesc: 'Tone-on-tone shadow stripe Giza cotton for distinguished Eid kurtas.',
        price: 7200,
        origPrice: 8400,
        disc: 14,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Long-Staple Giza Cotton',
        weave: 'Engineered Shadow Stripe Dobby',
        finishing: 'Silk-Touch Smooth Glaze',
        isNew: 1,
        isBest: 1,
        isFeat: 1,
        stock: 50,
        wash: 'Pre-shrink before tailoring. Light starch if desired.',
        colors: [
          { name: 'Classic Pure White', hex: '#FFFFFF' },
          { name: 'Almond Beige', hex: '#E6DAC8' },
          { name: 'Sterling Silver', hex: '#DCDCDC' },
          { name: 'Midnight Black', hex: '#141414' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Bespoke Textured Linen-Cotton Blend',
        slug: 'bespoke-textured-linen-cotton-blend',
        sku: 'JB-BLD-017',
        catId: 7,
        colId: 1,
        fabricType: 'Blended Fabrics',
        season: 'Summer',
        occasion: 'Everyday Wear',
        desc: 'A masterclass blend combining the cooling breathability of European flax linen with the crease-resistant softness of combed cotton. Perfect for daytime outdoor celebrations.',
        shortDesc: 'European flax linen & combed cotton blend with breezy open weave.',
        price: 5400,
        origPrice: 6200,
        disc: 13,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '55% Pure European Flax Linen, 45% Combed Cotton',
        weave: 'Linen Slub Cross-Weave',
        finishing: 'Enzyme Washed for Supreme Softness',
        isNew: 0,
        isBest: 0,
        isFeat: 0,
        stock: 65,
        wash: 'Cold hand wash. Line dry in shade. Warm iron while slightly damp.',
        colors: [
          { name: 'Natural Oatmeal', hex: '#E3DAC9' },
          { name: 'Sky Chambray', hex: '#9FB8D0' },
          { name: 'Sage Leaf', hex: '#9CAF88' },
          { name: 'Raw White', hex: '#FBFBFA' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Grandeur 6-Pound Summer Silk Boski',
        slug: 'grandeur-6-pound-summer-silk-boski',
        sku: 'JB-BOS-018',
        catId: 3,
        colId: 1,
        fabricType: 'Boski',
        season: 'Summer',
        occasion: 'Eid & Festive',
        desc: 'Spun at a lighter 6-pound density specifically calibrated for Pakistani summer weddings and humid evenings. Offers the same unmistakable gold Boski glow with enhanced airiness.',
        shortDesc: 'Summer-weight 6-Pound pure spun silk Boski with featherweight luxury hand.',
        price: 15500,
        origPrice: 17500,
        disc: 11,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Pure Spun Silk',
        weave: 'Fine Boski Silk Weave',
        finishing: 'Natural Silk Luster',
        isNew: 1,
        isBest: 0,
        isFeat: 1,
        stock: 30,
        wash: 'Dry clean only.',
        colors: [
          { name: 'Pure White Silk', hex: '#FFFFFF' },
          { name: 'Golden Off-White', hex: '#FBF7E7' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
      {
        name: 'Royal Heritage Heavy Winter Suiting',
        slug: 'royal-heritage-heavy-winter-suiting',
        sku: 'JB-SUT-019',
        catId: 8,
        colId: 2,
        fabricType: 'Premium Suiting',
        season: 'Winter',
        occasion: 'Wedding & Groom',
        desc: 'Substantial 380 GSM worsted suiting cloth with clean body and rich matte surface. Tailors exceptionally well for sherwanis, achkans, and high-collared bandhgala jackets.',
        shortDesc: 'Heavy 380 GSM worsted suiting fabric for traditional groom sherwanis & coats.',
        price: 13900,
        origPrice: 16000,
        disc: 13,
        length: '4.0 Meters Unstitched',
        width: '58 Inches',
        comp: '75% Fine Wool, 25% Silk-Luster Viscose',
        weave: 'Structured Cavalry Twill',
        finishing: 'Structured Tailored Hold',
        isNew: 0,
        isBest: 0,
        isFeat: 1,
        stock: 28,
        wash: 'Dry clean only.',
        colors: [
          { name: 'Jet Raven Black', hex: '#0B0B0C' },
          { name: 'Royal Emerald', hex: '#0C2C1D' },
          { name: 'Rich Maroon', hex: '#481922' },
          { name: 'Deep Navy', hex: '#142036' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
        ],
      },
      {
        name: 'Supreme Platinum Soft Latha',
        slug: 'supreme-platinum-soft-latha',
        sku: 'JB-LTH-020',
        catId: 6,
        colId: 1,
        fabricType: 'Latha',
        season: 'All Season',
        occasion: 'Everyday Wear',
        desc: 'For gentlemen who prefer a fluid, non-stiff cotton latha. Pure 60s combed yarn washed with organic softeners for an immediately wearable, smooth and breathable touch.',
        shortDesc: 'Non-stiff, soft-fall pure Egyptian cotton latha with butter-soft handfeel.',
        price: 4900,
        origPrice: 5600,
        disc: 12,
        length: '4.5 Meters Unstitched',
        width: '54 Inches',
        comp: '100% Combed Egyptian Cotton',
        weave: 'Ultra-Fine Muslin Latha Weave',
        finishing: 'Silicon Butter Soft Finish',
        isNew: 1,
        isBest: 1,
        isFeat: 0,
        stock: 85,
        wash: 'Pre-shrink 45 minutes in cold water. Line dry.',
        colors: [
          { name: 'Pure White', hex: '#FFFFFF' },
          { name: 'Milk Cream', hex: '#FAF7EE' },
        ],
        images: [
          { url: 'https://images.unsplash.com/photo-1586078130702-d208859b6223?auto=format&fit=crop&w=1000&q=80', label: 'Fabric View', primary: 1, sort: 1 },
          { url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80', label: 'Texture View', primary: 0, sort: 2 },
          { url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80', label: 'Styled Look', primary: 0, sort: 3 },
        ],
      },
    ];

    const prodStmt = db.prepare(`
      INSERT INTO products (
        name, slug, sku, category_id, collection_id, fabric_type, season, occasion,
        description, short_description, price, original_price, discount_percent,
        suit_length, fabric_width, composition, weave, finishing,
        is_new_arrival, is_bestseller, is_featured, stock_quantity, washing_instructions,
        rating_avg, review_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const colorStmt = db.prepare(
      `INSERT INTO product_colors (product_id, color_name, color_hex, in_stock) VALUES (?, ?, ?, 1)`
    );

    const imgStmt = db.prepare(
      `INSERT INTO product_images (product_id, image_url, label, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)`
    );

    for (const p of productsData) {
      const res = prodStmt.run(
        p.name,
        p.slug,
        p.sku,
        p.catId,
        p.colId,
        p.fabricType,
        p.season,
        p.occasion,
        p.desc,
        p.shortDesc,
        p.price,
        p.origPrice,
        p.disc,
        p.length,
        p.width,
        p.comp,
        p.weave,
        p.finishing,
        p.isNew,
        p.isBest,
        p.isFeat,
        p.stock,
        p.wash,
        4.9,
        Math.floor(12 + Math.random() * 45)
      );
      const newProdId = Number(res.lastInsertRowid);

      for (const col of p.colors) {
        colorStmt.run(newProdId, col.name, col.hex);
      }

      for (const img of p.images) {
        imgStmt.run(newProdId, img.url, img.label, img.primary, img.sort);
      }
    }

    // 4. Seed Homepage Campaign Banners
    const bannerStmt = db.prepare(`
      INSERT INTO homepage_banners (
        eyebrow, heading, subheading, button_text_1, button_link_1, button_text_2, button_link_2,
        desktop_image_url, mobile_image_url, badge_text, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    bannerStmt.run(
      'PREMIUM PAKISTANI FABRICS',
      'Style with\nPremium Fabrics',
      'Boski • Cotton • Wash & Wear • and More...',
      'Shop Now',
      '/shop',
      'Shop Pure Boski',
      '/shop?category=boski',
      '/assets/fabrics/jb_hero_banner.jpg',
      '/assets/fabrics/jb_hero_banner.jpg',
      'PREMIUM COLLECTION',
      1
    );

    bannerStmt.run(
      'FESTIVE & EID VAULT',
      'THE ROYAL BOSKI LEGACY',
      'Hand-Spun 8-Pound & 10-Pound Pure Mulberry Silks for Grand Ceremonies & Milestone Moments.',
      'View Boski Vault',
      '/shop?category=boski',
      'Shop Eid Specials',
      '/shop?collection=eid-collection',
      '/assets/fabrics/jb_fabric_boski.jpg',
      '/assets/fabrics/jb_fabric_boski.jpg',
      'HEIRLOOM SILK COLLECTION',
      2
    );

    bannerStmt.run(
      'SUMMER LUXURY EDIT',
      'FEATHERLIGHT EGYPTIAN COTTONS',
      'Naturally breathable, liquid-soft and crease-resilient unstitched suits built for the subcontinental climate.',
      'Shop Summer Collection',
      '/shop?collection=summer-collection',
      'Explore Wash & Wear',
      '/shop?category=wash-and-wear',
      '/assets/fabrics/jb_fabric_washwear.jpg',
      '/assets/fabrics/jb_fabric_washwear.jpg',
      'SUMMER 2026',
      3
    );

    // 5. Seed Website Settings
    db.prepare(`
      INSERT INTO website_settings (
        id, site_name, tagline, phone, whatsapp, email, address,
        announcement_text, announcement_enabled, free_delivery_threshold, flat_delivery_charge,
        bank_details_json, return_policy, shipping_policy, privacy_policy, terms_conditions,
        about_story_json, social_links_json
      ) VALUES (
        1,
        'JUTT BROTHERS',
        'Premium Men''s Unstitched Fabric & Luxury Textile Collection',
        '+92 300 8472911',
        '+92 300 8472911',
        'concierge@juttbrothers.com',
        'JB Textile Flagship, M.M. Alam Road, Gulberg III, Lahore, Pakistan',
        'Complimentary Nationwide Delivery on Orders Above Rs. 5,000 | New Eid & Summer Collections Available',
        1,
        5000,
        250,
        '{"bankName":"Meezan Bank Limited","accountTitle":"JUTT BROTHERS TEXTILES (PVT) LTD","accountNumber":"02840105928172","iban":"PK84MEZN0002840105928172","branch":"Gulberg III Branch, Lahore"}',
        'We offer a 7-day hassle-free exchange and return policy for uncut, original unstitched fabrics with all labels intact. Customized or cut pieces cannot be returned.',
        'Orders are dispatched via TCS, Leopards, or Call Courier within 24-48 hours. Delivery takes 2-3 business days across Pakistan. Free delivery on orders above Rs. 5,000.',
        'At Jutt Brothers, your personal information is protected with industry-standard 256-bit encryption. We never sell or share customer contact records.',
        'All fabric lengths are standardized at 4.5 Meters (Bara Arz 54-56 Inches) unless explicitly labeled otherwise. Prices are inclusive of all local sales taxes.',
        '{"heroHeading":"THE ART OF FINE FABRIC","heroSubtitle":"Craftsmanship, Heritage, and Uncompromising Purity in Every Yarn.","content":"Founded on a deep reverence for classical subcontinental menswear, JUTT BROTHERS curates the finest natural fibers across the globe. From 100% Giza Egyptian cottons and authentic Chinese Mulberry silk Boski to handwoven Swati winter khaddar, our mission is to clothe the modern gentleman in timeless distinction. Each fabric undergoes rigorous shrinkage tests, color-fastness analysis, and handfeel inspection before bearing the JB seal.","heritageYear":"1994","values":[{"title":"Artisanal Purity","description":"Zero synthetic compromises. Pure cottons, silks, and wools harvested responsibly."},{"title":"Standard 4.5m Cut","description":"Generous, uncompromised yardage providing complete freedom for traditional shalwar kameez or modern waistcoats."},{"title":"Nationwide Trust","description":"Over 85,000 satisfied patrons across Lahore, Karachi, Islamabad, and international diaspora."}]}',
        '{"instagram":"https://instagram.com","facebook":"https://facebook.com","tiktok":"https://tiktok.com","youtube":"https://youtube.com"}'
      )
    `).run();

    // 6. Seed Coupons
    const couponStmt = db.prepare(`
      INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, usage_limit, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);
    couponStmt.run('WELCOME10', 'percentage', 10, 3000, 2000, 1000);
    couponStmt.run('EID500', 'fixed', 500, 5000, 500, 500);
    couponStmt.run('JB1000', 'fixed', 1000, 10000, 1000, 200);
    couponStmt.run('FREESHIP', 'fixed', 250, 2000, 250, 500);

    // 7. Seed Reviews
    const reviewStmt = db.prepare(`
      INSERT INTO reviews (product_id, user_name, user_city, rating, review_text, status, is_featured)
      VALUES (?, ?, ?, ?, ?, 'approved', 1)
    `);
    reviewStmt.run(
      1,
      'Chaudhry Usman Tariq',
      'Lahore',
      5,
      'Mashallah, the Giza cotton handfeel is extraordinary. Pre-shrunk as instructed and my tailor was amazed by the weave tightness. Will order more colors for Eid.'
    );
    reviewStmt.run(
      2,
      'Barrister Hamza Malik',
      'Islamabad',
      5,
      'Original 8-Pound Boski is so hard to find online in Pakistan, but Jutt Brothers delivered authentic purity. The fall and luster is completely royal.'
    );
    reviewStmt.run(
      3,
      'Sardar Bilal Jutt',
      'Faisalabad',
      5,
      'Wore the Royal Classic Wash & Wear during a full day of traveling and meetings. Not a single wrinkle on the chest or arms. Best fabric in this price bracket.'
    );
    reviewStmt.run(
      5,
      'Dr. Farhan Qureshi',
      'Karachi',
      5,
      'The Kohinoor Karandi has that exact raw-silk slub texture that makes an evening kurta stand out. Luxury packaging and delivered in 2 days via TCS.'
    );
    reviewStmt.run(
      4,
      'Malik Arshad Khan',
      'Peshawar',
      5,
      'Traditional heavy Swati khaddar at its best. Warm, authentic, and perfect fall for Peshawari shalwar kameez. Highly recommended!'
    );

    // 8. Seed Sample Customer & Admin Accounts
    const salt = bcrypt.genSaltSync(10);
    const customerHash = bcrypt.hashSync('Customer123!', salt);
    const ownerPassEnv = process.env.OWNER_VERIFICATION_PASSWORD || '99629962';
    const ownerHash =
      process.env.OWNER_VERIFICATION_PASSWORD_HASH ||
      bcrypt.hashSync(ownerPassEnv, 12);
    const ownerEmail = (process.env.OWNER_EMAIL || 'asimj1234567@gmail.com').toLowerCase();

    // Owner security table
    db.prepare(`
      INSERT INTO owner_security (id, authorized_email, password_hash)
      VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET authorized_email = excluded.authorized_email, password_hash = excluded.password_hash
    `).run(ownerEmail, ownerHash);

    // Owner in users table
    db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, address, city, province)
      VALUES ('Jutt Brothers Admin', ?, '+92 300 8472911', ?, 'owner', 'M.M. Alam Road', 'Lahore', 'Punjab')
      ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = 'owner'
    `).run(ownerEmail, ownerHash);

    // Sample Customer
    const sampleCustRes = db.prepare(`
      INSERT INTO users (name, email, phone, password_hash, role, address, city, province, postal_code)
      VALUES ('Taimoor Shah', 'customer@juttbrothers.com', '+92 321 4455667', ?, 'customer', 'House 42-B, Phase 5, DHA', 'Lahore', 'Punjab', '54000')
      ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash
    `).run(customerHash);
    const sampleCustId = Number(sampleCustRes.lastInsertRowid) || 2;

    // 9. Seed Sample Orders
    const sampleOrders = [
      {
        num: 'JB-2026-9041',
        userId: sampleCustId,
        name: 'Taimoor Shah',
        email: 'customer@juttbrothers.com',
        phone: '+92 321 4455667',
        addr: 'House 42-B, Phase 5, DHA',
        city: 'Lahore',
        prov: 'Punjab',
        sub: 13700,
        ship: 0,
        disc: 500,
        tot: 13200,
        payMethod: 'cod',
        payStat: 'pending',
        ordStat: 'processing',
        courier: 'TCS Express',
        track: 'TCS78291410',
        items: [
          { prodId: 1, name: 'Imperial Egyptian Giza Cotton', sku: 'JB-COT-001', fabric: 'Premium Cotton', col: 'Midnight Navy', hex: '#16233B', qty: 2, price: 6850, img: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80' },
        ],
      },
      {
        num: 'JB-2026-8974',
        userId: sampleCustId,
        name: 'Taimoor Shah',
        email: 'customer@juttbrothers.com',
        phone: '+92 321 4455667',
        addr: 'House 42-B, Phase 5, DHA',
        city: 'Lahore',
        prov: 'Punjab',
        sub: 18500,
        ship: 0,
        disc: 1850,
        tot: 16650,
        payMethod: 'card',
        payStat: 'paid',
        ordStat: 'delivered',
        courier: 'Leopards Courier',
        track: 'LEO99482103',
        items: [
          { prodId: 2, name: 'Signature 8-Pound Pure Silk Boski', sku: 'JB-BOS-002', fabric: 'Boski', col: 'Traditional Off-White', hex: '#FDFCF7', qty: 1, price: 18500, img: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=600&q=80' },
        ],
      },
      {
        num: 'JB-2026-9102',
        userId: null,
        name: 'Saad Ur Rehman',
        email: 'saad.rehman@gmail.com',
        phone: '+92 300 9876543',
        addr: 'Apartment 304, Creek Vistas, Clifton',
        city: 'Karachi',
        prov: 'Sindh',
        sub: 4950,
        ship: 250,
        disc: 0,
        tot: 5200,
        payMethod: 'cod',
        payStat: 'pending',
        ordStat: 'shipped',
        courier: 'Trax Logistics',
        track: 'TRX48192041',
        items: [
          { prodId: 3, name: 'Royal Classic Wrinkle-Free Wash & Wear', sku: 'JB-WNW-003', fabric: 'Wash & Wear', col: 'Jet Black', hex: '#111111', qty: 1, price: 4950, img: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=600&q=80' },
        ],
      },
    ];

    const orderStmt = db.prepare(`
      INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address, shipping_city, shipping_province, subtotal, delivery_charges,
        discount_amount, total_amount, payment_method, payment_status, order_status,
        tracking_courier, tracking_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const itemStmt = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, product_sku, fabric_type,
        color_name, color_hex, quantity, unit_price, total_price, image_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const o of sampleOrders) {
      const oRes = orderStmt.run(
        o.num,
        o.userId,
        o.name,
        o.email,
        o.phone,
        o.addr,
        o.city,
        o.prov,
        o.sub,
        o.ship,
        o.disc,
        o.tot,
        o.payMethod,
        o.payStat,
        o.ordStat,
        o.courier,
        o.track
      );
      const orderId = Number(oRes.lastInsertRowid);
      for (const it of o.items) {
        itemStmt.run(
          orderId,
          it.prodId,
          it.name,
          it.sku,
          it.fabric,
          it.col,
          it.hex,
          it.qty,
          it.price,
          it.qty * it.price,
          it.img
        );
      }
    }
  });
}
