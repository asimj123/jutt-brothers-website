import { db } from './db.ts';
import type {
  Category,
  Collection,
  HomepageBanner,
  Order,
  OrderItem,
  Product,
  ProductColor,
  ProductImage,
  Review,
  UserAccount,
  WebsiteSettings,
} from '../src/types/fabric.ts';

export function sanitizeProduct(row: any): Product {
  const colors = db
    .prepare(`SELECT id, product_id as productId, color_name as colorName, color_hex as colorHex, in_stock as inStock FROM product_colors WHERE product_id = ?`)
    .all(row.id) as unknown as ProductColor[];

  const images = db
    .prepare(`SELECT id, product_id as productId, image_url as imageUrl, label, is_primary as isPrimary, sort_order as sortOrder, alt_text as altText FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC`)
    .all(row.id) as unknown as ProductImage[];

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    categoryId: row.category_id,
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
    stockQuantity: Number(row.stock_quantity),
    washingInstructions: row.washing_instructions,
    seoTitle: row.seo_title || undefined,
    seoDescription: row.seo_description || undefined,
    ratingAvg: Number(row.rating_avg || 4.9),
    reviewCount: Number(row.review_count || 0),
    colors,
    images,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getProductByIdOrSlug(idOrSlug: string | number): Product | null {
  const query = typeof idOrSlug === 'number' || !isNaN(Number(idOrSlug))
    ? `SELECT p.*, c.name as category_name, col.name as collection_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN collections col ON col.id = p.collection_id
       WHERE p.id = ?`
    : `SELECT p.*, c.name as category_name, col.name as collection_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN collections col ON col.id = p.collection_id
       WHERE p.slug = ?`;

  const row = db.prepare(query).get(idOrSlug);
  return row ? sanitizeProduct(row) : null;
}

export function getAllProducts(filters?: {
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
}) {
  let sql = `
    SELECT p.*, c.name as category_name, col.name as collection_name
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN collections col ON col.id = p.collection_id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (!filters?.includeInactive) {
    sql += ` AND p.is_active = 1`;
  }
  if (filters?.categoryId) {
    sql += ` AND p.category_id = ?`;
    params.push(filters.categoryId);
  }
  if (filters?.categorySlug && filters.categorySlug !== 'all') {
    sql += ` AND c.slug = ?`;
    params.push(filters.categorySlug);
  }
  if (filters?.collectionSlug) {
    sql += ` AND col.slug = ?`;
    params.push(filters.collectionSlug);
  }
  if (filters?.fabricType) {
    sql += ` AND p.fabric_type = ?`;
    params.push(filters.fabricType);
  }
  if (filters?.season) {
    sql += ` AND (p.season = ? OR p.season = 'All Season')`;
    params.push(filters.season);
  }
  if (filters?.occasion) {
    sql += ` AND p.occasion = ?`;
    params.push(filters.occasion);
  }
  if (filters?.isNewArrival) {
    sql += ` AND p.is_new_arrival = 1`;
  }
  if (filters?.isBestseller) {
    sql += ` AND p.is_bestseller = 1`;
  }
  if (filters?.isFeatured) {
    sql += ` AND p.is_featured = 1`;
  }
  if (filters?.minPrice !== undefined) {
    sql += ` AND p.price >= ?`;
    params.push(filters.minPrice);
  }
  if (filters?.maxPrice !== undefined) {
    sql += ` AND p.price <= ?`;
    params.push(filters.maxPrice);
  }
  if (filters?.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    sql += ` AND (p.name LIKE ? OR p.sku LIKE ? OR p.fabric_type LIKE ? OR p.description LIKE ? OR c.name LIKE ?)`;
    params.push(q, q, q, q, q);
  }

  // Sorting
  switch (filters?.sortBy) {
    case 'price_asc':
      sql += ` ORDER BY p.price ASC`;
      break;
    case 'price_desc':
      sql += ` ORDER BY p.price DESC`;
      break;
    case 'popularity':
    case 'bestseller':
      sql += ` ORDER BY p.is_bestseller DESC, p.review_count DESC`;
      break;
    case 'newest':
    default:
      sql += ` ORDER BY p.is_new_arrival DESC, p.id DESC`;
      break;
  }

  if (filters?.limit) {
    sql += ` LIMIT ?`;
    params.push(filters.limit);
    if (filters?.offset) {
      sql += ` OFFSET ?`;
      params.push(filters.offset);
    }
  }

  const rows = db.prepare(sql).all(...params);
  return rows.map(sanitizeProduct);
}

export function getAllCategories(): Category[] {
  const rows = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = 1) as product_count
    FROM categories c
    WHERE c.is_active = 1
    ORDER BY c.sort_order ASC, c.id ASC
  `).all() as any[];

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: r.image_url,
    bannerUrl: r.banner_url,
    sortOrder: r.sort_order,
    isActive: Boolean(r.is_active),
    productCount: Number(r.product_count || 0),
  }));
}

export function getAllCollections(): Collection[] {
  const rows = db.prepare(`
    SELECT col.*, (SELECT COUNT(*) FROM products WHERE collection_id = col.id AND is_active = 1) as product_count
    FROM collections col
    WHERE col.is_active = 1
    ORDER BY col.sort_order ASC, col.id ASC
  `).all() as any[];

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: r.image_url,
    sortOrder: r.sort_order,
    isActive: Boolean(r.is_active),
    productCount: Number(r.product_count || 0),
  }));
}

export function getHomepageBanners(): HomepageBanner[] {
  const rows = db.prepare(`SELECT * FROM homepage_banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`).all() as any[];
  return rows.map((r) => ({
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
  }));
}

export function getWebsiteSettings(): WebsiteSettings {
  const row = db.prepare(`SELECT * FROM website_settings WHERE id = 1`).get() as any;
  if (!row) {
    return {
      id: 1,
      siteName: 'JUTT BROTHERS',
      tagline: "Premium Men's Unstitched Fabric & Luxury Textile Collection",
      phone: '+92 300 8472911',
      whatsapp: '+92 300 8472911',
      customerService: '+92 300 8472911',
      email: 'concierge@juttbrothers.com',
      address: 'JB Textile Flagship, M.M. Alam Road, Gulberg III, Lahore, Pakistan',
      announcementText: 'Complimentary Nationwide Delivery on Orders Above Rs. 5,000 | New Eid & Summer Collections Available',
      announcementEnabled: true,
      freeDeliveryThreshold: 5000,
      flatDeliveryCharge: 250,
      bankDetails: {
        bankName: 'Meezan Bank Limited',
        accountTitle: 'JUTT BROTHERS TEXTILES (PVT) LTD',
        accountNumber: '02840105928172',
        iban: 'PK84MEZN0002840105928172',
        branchCode: '0284',
      },
      returnPolicy: '7-day hassle-free return and exchange for uncut fabrics.',
      shippingPolicy: 'Nationwide delivery via TCS / Leopards within 2-3 business days.',
      privacyPolicy: 'Your privacy is protected with industry-standard encryption.',
      termsConditions: 'Standard 4.5 meters unstitched cut.',
      aboutStory: {
        heroHeading: 'THE ART OF FINE FABRIC',
        heroSubtitle: 'Craftsmanship, Heritage, and Uncompromising Purity in Every Yarn.',
        content: 'Founded on a reverence for classical subcontinental menswear, JUTT BROTHERS curates the finest natural fibers across the globe.',
        heritageYear: '1994',
        values: [
          { title: 'Artisanal Purity', description: 'Zero synthetic compromises.' },
          { title: 'Standard 4.5m Cut', description: 'Generous yardage for full traditional suit.' },
        ],
      },
      socialLinks: {
        instagram: 'https://instagram.com',
        facebook: 'https://facebook.com',
        tiktok: 'https://tiktok.com',
        youtube: 'https://youtube.com',
      },
    };
  }

  let bankDetails = {
    bankName: 'Meezan Bank Limited',
    accountTitle: 'JUTT BROTHERS TEXTILES (PVT) LTD',
    accountNumber: '02840105928172',
    iban: 'PK84MEZN0002840105928172',
    branchCode: '0284',
  };
  try {
    bankDetails = JSON.parse(row.bank_details_json);
  } catch {}

  let aboutStory = {
    heroHeading: 'THE ART OF FINE FABRIC',
    heroSubtitle: 'Craftsmanship, Heritage, and Uncompromising Purity in Every Yarn.',
    content: 'Founded on a reverence for classical subcontinental menswear...',
    heritageYear: '1994',
    values: [],
  };
  try {
    aboutStory = JSON.parse(row.about_story_json);
  } catch {}

  let socialLinks = { instagram: '', facebook: '', tiktok: '', youtube: '' };
  try {
    socialLinks = JSON.parse(row.social_links_json);
  } catch {}

  return {
    id: row.id,
    siteName: row.site_name,
    tagline: row.tagline,
    phone: row.phone,
    whatsapp: row.whatsapp,
    customerService: row.customer_service || row.whatsapp || '',
    email: row.email,
    address: row.address,
    announcementText: row.announcement_text,
    announcementEnabled: Boolean(row.announcement_enabled),
    freeDeliveryThreshold: Number(row.free_delivery_threshold),
    flatDeliveryCharge: Number(row.flat_delivery_charge),
    bankDetails,
    returnPolicy: row.return_policy,
    shippingPolicy: row.shipping_policy,
    privacyPolicy: row.privacy_policy,
    termsConditions: row.terms_conditions,
    aboutStory,
    socialLinks,
  };
}

export function getOrderByIdOrNumber(idOrNumber: string | number): Order | null {
  const query = typeof idOrNumber === 'number' || (!isNaN(Number(idOrNumber)) && !String(idOrNumber).startsWith('JB-'))
    ? `SELECT * FROM orders WHERE id = ?`
    : `SELECT * FROM orders WHERE order_number = ?`;

  const row = db.prepare(query).get(idOrNumber) as any;
  if (!row) return null;

  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(row.id) as any[];

  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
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
      id: it.id,
      orderId: it.order_id,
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

export function getUserById(userId: number): UserAccount | null {
  const row = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as any;
  if (!row) return null;
  return {
    id: row.id,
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

export function getApprovedReviews(limit = 10): Review[] {
  const rows = db.prepare(`
    SELECT r.*, p.name as product_name
    FROM reviews r
    LEFT JOIN products p ON p.id = r.product_id
    WHERE r.status = 'approved'
    ORDER BY r.is_featured DESC, r.id DESC
    LIMIT ?
  `).all(limit) as any[];

  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.product_name,
    userName: r.user_name,
    userCity: r.user_city,
    userEmail: r.user_email,
    rating: r.rating,
    reviewText: r.review_text,
    status: r.status,
    isFeatured: Boolean(r.is_featured),
    createdAt: r.created_at,
  }));
}
