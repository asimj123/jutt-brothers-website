import { getDb, DEFAULT_HERO_FEATURES, type Queryable } from './db.ts';
import type {
  HomepageBanner,
  Order,
  Product,
  ProductColor,
  ProductImage,
  Review,
  UserAccount,
  WebsiteSettings,
} from '../src/types/fabric.ts';

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, col.name AS collection_name
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN collections col ON col.id = p.collection_id
`;

/** Loads colours + images for many products in two queries. */
async function hydrateProducts(rows: any[], q?: Queryable): Promise<Product[]> {
  if (rows.length === 0) return [];
  const db = q ?? (await getDb());
  const ids = rows.map((r) => Number(r.id));
  const placeholders = ids.map(() => '?').join(',');
  const colors = await db.all(
    `SELECT id, product_id, color_name, color_hex, in_stock FROM product_colors WHERE product_id IN (${placeholders}) ORDER BY id ASC`,
    ids
  );
  const images = await db.all(
    `SELECT id, product_id, image_url, label, is_primary, sort_order, alt_text FROM product_images WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`,
    ids
  );
  const colorMap = new Map<number, ProductColor[]>();
  for (const c of colors) {
    const list = colorMap.get(Number(c.product_id)) ?? [];
    list.push({
      id: Number(c.id),
      productId: Number(c.product_id),
      colorName: c.color_name,
      colorHex: c.color_hex,
      inStock: Boolean(c.in_stock),
    });
    colorMap.set(Number(c.product_id), list);
  }
  const imageMap = new Map<number, ProductImage[]>();
  for (const i of images) {
    const list = imageMap.get(Number(i.product_id)) ?? [];
    list.push({
      id: Number(i.id),
      productId: Number(i.product_id),
      imageUrl: i.image_url,
      label: i.label,
      isPrimary: Boolean(i.is_primary),
      sortOrder: Number(i.sort_order),
      altText: i.alt_text,
    });
    imageMap.set(Number(i.product_id), list);
  }
  return rows.map((row) => mapProduct(row, colorMap.get(Number(row.id)) ?? [], imageMap.get(Number(row.id)) ?? []));
}

function mapProduct(row: any, colors: ProductColor[], images: ProductImage[]): Product {
  return {
    id: Number(row.id),
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    categoryId: row.category_id ?? 0,
    categoryName: row.category_name || undefined,
    collectionId: row.collection_id || null,
    collectionName: row.collection_name || null,
    fabricType: row.fabric_type,
    season: row.season,
    occasion: row.occasion,
    description: row.description,
    shortDescription: row.short_description,
    price: Number(row.price),
    originalPrice: row.original_price ? Number(row.original_price) : null,
    discountPercent: row.discount_percent ? Number(row.discount_percent) : null,
    suitLength: row.suit_length,
    fabricWidth: row.fabric_width,
    composition: row.composition,
    weave: row.weave,
    finishing: row.finishing,
    isNewArrival: Boolean(row.is_new_arrival),
    isBestseller: Boolean(row.is_bestseller),
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order || 0),
    stockQuantity: Number(row.stock_quantity),
    washingInstructions: row.washing_instructions,
    seoTitle: row.seo_title || undefined,
    seoDescription: row.seo_description || undefined,
    ratingAvg: Number(row.rating_avg ?? 5),
    reviewCount: Number(row.review_count || 0),
    colors,
    images,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProductByIdOrSlug(idOrSlug: string | number, q?: Queryable): Promise<Product | null> {
  const db = q ?? (await getDb());
  const byId = typeof idOrSlug === 'number' || /^\d+$/.test(String(idOrSlug));
  const row = await db.get(`${PRODUCT_SELECT} WHERE ${byId ? 'p.id' : 'p.slug'} = ?`, [
    byId ? Number(idOrSlug) : String(idOrSlug),
  ]);
  if (!row) return null;
  const [product] = await hydrateProducts([row], db);
  return product;
}

export interface ProductFilters {
  categoryId?: number;
  categorySlug?: string;
  collectionSlug?: string;
  fabricType?: string;
  season?: string;
  occasion?: string;
  search?: string;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isFeatured?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}

function buildProductWhere(filters: ProductFilters = {}) {
  let where = ' WHERE 1=1';
  const params: unknown[] = [];
  if (!filters.includeInactive) where += ' AND p.is_active = 1';
  if (filters.categoryId) {
    where += ' AND p.category_id = ?';
    params.push(filters.categoryId);
  }
  if (filters.categorySlug && filters.categorySlug !== 'all') {
    where += ' AND c.slug = ?';
    params.push(filters.categorySlug);
  }
  if (filters.collectionSlug && filters.collectionSlug !== 'all') {
    where += ' AND col.slug = ?';
    params.push(filters.collectionSlug);
  }
  if (filters.fabricType) {
    where += ' AND p.fabric_type = ?';
    params.push(filters.fabricType);
  }
  if (filters.season) {
    where += " AND (p.season = ? OR p.season = 'All Season')";
    params.push(filters.season);
  }
  if (filters.occasion) {
    where += ' AND p.occasion = ?';
    params.push(filters.occasion);
  }
  if (filters.isNewArrival) where += ' AND p.is_new_arrival = 1';
  if (filters.isBestseller) where += ' AND p.is_bestseller = 1';
  if (filters.isFeatured) where += ' AND p.is_featured = 1';
  if (filters.minPrice !== undefined && !Number.isNaN(filters.minPrice)) {
    where += ' AND p.price >= ?';
    params.push(filters.minPrice);
  }
  if (filters.maxPrice !== undefined && !Number.isNaN(filters.maxPrice)) {
    where += ' AND p.price <= ?';
    params.push(filters.maxPrice);
  }
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim().toLowerCase()}%`;
    where +=
      ' AND (LOWER(p.name) LIKE ? OR LOWER(p.sku) LIKE ? OR LOWER(p.fabric_type) LIKE ? OR LOWER(p.description) LIKE ?)';
    params.push(term, term, term, term);
  }
  return { where, params };
}

export async function countProducts(filters: ProductFilters = {}): Promise<number> {
  const db = await getDb();
  const { where, params } = buildProductWhere(filters);
  const row = await db.get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN collections col ON col.id = p.collection_id ${where}`,
    params
  );
  return Number(row?.c || 0);
}

export async function getAllProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const db = await getDb();
  const { where, params } = buildProductWhere(filters);
  let sql = PRODUCT_SELECT + where;
  switch (filters.sortBy) {
    case 'price_asc':
      sql += ' ORDER BY p.price ASC, p.id DESC';
      break;
    case 'price_desc':
      sql += ' ORDER BY p.price DESC, p.id DESC';
      break;
    case 'popularity':
    case 'bestseller':
      sql += ' ORDER BY p.is_bestseller DESC, p.review_count DESC, p.id DESC';
      break;
    case 'newest':
      sql += ' ORDER BY p.id DESC';
      break;
    case 'display':
    default:
      sql += ' ORDER BY p.sort_order ASC, p.id DESC';
      break;
  }
  if (filters.limit) {
    sql += ' LIMIT ?';
    params.push(filters.limit);
    if (filters.offset) {
      sql += ' OFFSET ?';
      params.push(filters.offset);
    }
  }
  const rows = await db.all(sql, params);
  return hydrateProducts(rows, db);
}

export async function getAllCategories() {
  const db = await getDb();
  const rows = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
  return rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: r.image_url,
    bannerUrl: r.banner_url,
    sortOrder: Number(r.sort_order),
    isActive: Boolean(r.is_active),
  }));
}

export function parseJson<T>(value: unknown, fallback: T): T {
  try {
    const parsed = JSON.parse(String(value ?? ''));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function mapBanner(r: any): HomepageBanner {
  const features = parseJson<string[]>(r.features_json, DEFAULT_HERO_FEATURES);
  return {
    id: Number(r.id),
    eyebrow: r.eyebrow,
    heading: r.heading,
    subheading: r.subheading,
    features: Array.isArray(features) ? features.map(String) : DEFAULT_HERO_FEATURES,
    buttonText1: r.button_text_1,
    buttonLink1: r.button_link_1,
    buttonText2: r.button_text_2,
    buttonLink2: r.button_link_2,
    desktopImageUrl: r.desktop_image_url,
    mobileImageUrl: r.mobile_image_url,
    badgeText: r.badge_text,
    desktopPosition: r.desktop_position || '50% 50%',
    mobilePosition: r.mobile_position || '70% 50%',
    desktopZoom: Number(r.desktop_zoom ?? 1),
    mobileZoom: Number(r.mobile_zoom ?? 1),
    overlayOpacity: Number(r.overlay_opacity ?? 20),
    isPrimary: Boolean(r.is_primary),
    sortOrder: Number(r.sort_order),
    isActive: Boolean(r.is_active),
  };
}

/** Banners in display order: the primary banner first, then by sort order. */
export async function getBanners(onlyActive: boolean): Promise<HomepageBanner[]> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT * FROM homepage_banners ${onlyActive ? 'WHERE is_active = 1' : ''}
     ORDER BY sort_order ASC, id ASC`
  );
  return rows.map(mapBanner);
}

const DEFAULT_BANK = { bankName: '', accountTitle: '', accountNumber: '', iban: '', branchCode: '' };

export async function getWebsiteSettings(): Promise<WebsiteSettings> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM website_settings WHERE id = 1');
  const r = row ?? {};
  return {
    id: 1,
    siteName: r.site_name || 'JUTT BROTHERS',
    tagline: r.tagline || '',
    phone: r.phone || '',
    whatsapp: r.whatsapp || '',
    customerService: r.customer_service || '',
    email: r.email || '',
    address: r.address || '',
    businessHours: r.business_hours || '',
    announcementText: r.announcement_text || '',
    announcementEnabled: Boolean(r.announcement_enabled ?? 1),
    freeDeliveryThreshold: Number(r.free_delivery_threshold ?? 5000),
    flatDeliveryCharge: Number(r.flat_delivery_charge ?? 250),
    bankDetails: { ...DEFAULT_BANK, ...parseJson(r.bank_details_json, {}) },
    returnPolicy: r.return_policy || '',
    shippingPolicy: r.shipping_policy || '',
    privacyPolicy: r.privacy_policy || '',
    termsConditions: r.terms_conditions || '',
    aboutStory: {
      heroHeading: '',
      heroSubtitle: '',
      content: '',
      heritageYear: '',
      values: [],
      ...parseJson(r.about_story_json, {}),
    },
    socialLinks: { instagram: '', facebook: '', tiktok: '', youtube: '', ...parseJson(r.social_links_json, {}) },
  };
}

function mapOrder(row: any, items: any[]): Order {
  return {
    id: Number(row.id),
    orderNumber: row.order_number,
    userId: row.user_id ?? null,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    shippingAddress: row.shipping_address,
    shippingCity: row.shipping_city,
    shippingProvince: row.shipping_province,
    shippingPostalCode: row.shipping_postal_code,
    deliveryInstructions: row.delivery_instructions,
    subtotal: Number(row.subtotal),
    deliveryCharges: Number(row.delivery_charges),
    discountAmount: Number(row.discount_amount),
    totalAmount: Number(row.total_amount),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    trackingCourier: row.tracking_courier,
    trackingNumber: row.tracking_number,
    couponCode: row.coupon_code,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((it) => ({
      id: Number(it.id),
      orderId: Number(it.order_id),
      productId: it.product_id,
      productName: it.product_name,
      productSku: it.product_sku,
      fabricType: it.fabric_type,
      colorName: it.color_name,
      colorHex: it.color_hex,
      quantity: Number(it.quantity),
      unitPrice: Number(it.unit_price),
      totalPrice: Number(it.total_price),
      suitLength: it.suit_length,
      imageUrl: it.image_url,
    })),
  };
}

/** Loads many orders with their items in two queries. */
export async function hydrateOrders(rows: any[]): Promise<Order[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const ids = rows.map((r) => Number(r.id));
  const items = await db.all(
    `SELECT * FROM order_items WHERE order_id IN (${ids.map(() => '?').join(',')}) ORDER BY id ASC`,
    ids
  );
  const byOrder = new Map<number, any[]>();
  for (const it of items) {
    const list = byOrder.get(Number(it.order_id)) ?? [];
    list.push(it);
    byOrder.set(Number(it.order_id), list);
  }
  return rows.map((r) => mapOrder(r, byOrder.get(Number(r.id)) ?? []));
}

export async function getOrderByIdOrNumber(idOrNumber: string | number): Promise<Order | null> {
  const db = await getDb();
  const byId = typeof idOrNumber === 'number' || /^\d+$/.test(String(idOrNumber));
  const row = await db.get(`SELECT * FROM orders WHERE ${byId ? 'id' : 'order_number'} = ?`, [
    byId ? Number(idOrNumber) : String(idOrNumber).toUpperCase(),
  ]);
  if (!row) return null;
  const [order] = await hydrateOrders([row]);
  return order;
}

export async function getUserById(userId: number): Promise<UserAccount | null> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    address: row.address,
    city: row.city,
    province: row.province,
    postalCode: row.postal_code,
    createdAt: row.created_at,
  };
}

export function mapReview(r: any): Review {
  return {
    id: Number(r.id),
    productId: r.product_id ?? null,
    productName: r.product_name || undefined,
    userName: r.user_name,
    userCity: r.user_city || '',
    userEmail: r.user_email || '',
    rating: Number(r.rating),
    reviewText: r.review_text,
    status: r.status,
    isFeatured: Boolean(r.is_featured),
    imageUrl: r.image_url || '',
    createdAt: r.created_at,
  };
}

/** Reviews the admin chose to show on the homepage. */
export async function getHomepageReviews(limit = 12): Promise<Review[]> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT r.*, p.name AS product_name FROM reviews r
     LEFT JOIN products p ON p.id = r.product_id
     WHERE r.status = 'approved' AND r.is_featured = 1
     ORDER BY r.created_at DESC, r.id DESC LIMIT ?`,
    [limit]
  );
  return rows.map(mapReview);
}
