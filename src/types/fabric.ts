export type FabricType =
  | 'Premium Cotton'
  | 'Wash & Wear'
  | 'Boski'
  | 'Pure Boski Silk'
  | 'Khaddar'
  | 'Heritage Khaddar'
  | 'Karandi'
  | 'Luxury Karandi'
  | 'Latha'
  | 'Classic Latha'
  | 'Blended Fabric'
  | 'Blended Fabrics'
  | 'Premium Suiting'
  | 'Tropical Wool Suiting';

export type Season = 'Summer' | 'Winter' | 'All Season' | 'Mid-Season';

export type Occasion =
  | 'Everyday Wear'
  | 'Everyday Luxury'
  | 'Formal & Luxury'
  | 'Executive Formal'
  | 'Eid & Festive'
  | 'Royal Festive / Eid'
  | 'Wedding & Groom'
  | 'Wedding & Sherwani'
  | 'Office Wear';

export interface ProductColor {
  id?: number;
  productId?: number;
  colorName: string;
  colorHex: string;
  inStock?: boolean;
}

export type ProductImageType =
  | 'Fabric View'
  | 'Texture View'
  | 'Styled Look'
  | 'Model Gallery'
  | 'Details';

export interface ProductImage {
  id?: number;
  productId?: number;
  imageUrl: string;
  label: ProductImageType | string;
  isPrimary: boolean;
  sortOrder: number;
  altText?: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  categoryId: number;
  categoryName?: string;
  collectionId: number | null;
  collectionName?: string | null;
  fabricType: string;
  season: string;
  occasion: string;
  description: string;
  shortDescription: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  suitLength: string; // e.g., "4.5 Meters Unstitched"
  fabricWidth: string; // e.g., "54-56 Inches (Bara Arz)"
  composition: string;
  weave: string;
  finishing: string;
  isNewArrival: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder?: number;
  stockQuantity: number;
  washingInstructions: string;
  seoTitle?: string;
  seoDescription?: string;
  ratingAvg: number;
  reviewCount: number;
  colors: ProductColor[];
  images: ProductImage[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  bannerUrl: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface Collection {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface CartItem {
  id?: string;
  productId: number;
  productName: string;
  productSku: string;
  unitPrice: number;
  originalPrice?: number | null;
  fabricType: string;
  colorName: string;
  colorHex: string;
  suitLength: string;
  imageUrl: string;
  quantity: number;
  stockQuantity?: number;
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'dispatched'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'card' | 'bank_transfer';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderItem {
  id: number;
  orderId: number;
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
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingProvince: string;
  shippingPostalCode: string;
  deliveryInstructions: string;
  subtotal: number;
  deliveryCharges: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  trackingCourier: string | null;
  trackingNumber: string | null;
  couponCode: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface UserAccount {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin' | 'owner';
  address?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  createdAt?: string;
}

export interface Coupon {
  id: number;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number | null;
  usageLimit: number;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}

export interface Review {
  id: number;
  productId: number | null;
  productName?: string;
  userName: string;
  userCity: string;
  userEmail: string;
  rating: number;
  reviewText: string;
  status: 'pending' | 'approved' | 'rejected';
  isFeatured: boolean;
  /** Optional customer photo (e.g. the stitched suit). Empty when none. */
  imageUrl: string;
  createdAt: string;
}

export interface HomepageBanner {
  id: number;
  eyebrow: string;
  heading: string;
  subheading: string;
  features: string[];
  buttonText1: string;
  buttonLink1: string;
  buttonText2: string;
  buttonLink2: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  badgeText: string;
  desktopPosition?: string;
  mobilePosition?: string;
  desktopZoom?: number;
  mobileZoom?: number;
  overlayOpacity?: number;
  isPrimary: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface WebsiteSettings {
  id: number;
  siteName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  customerService: string;
  email: string;
  address: string;
  businessHours: string;
  announcementText: string;
  announcementEnabled: boolean;
  freeDeliveryThreshold: number;
  flatDeliveryCharge: number;
  bankDetails: {
    bankName: string;
    accountTitle: string;
    accountNumber: string;
    iban: string;
    branchCode: string;
  };
  returnPolicy: string;
  shippingPolicy: string;
  privacyPolicy: string;
  termsConditions: string;
  aboutStory: {
    heroHeading: string;
    heroSubtitle: string;
    content: string;
    heritageYear: string;
    values: Array<{ title: string; description: string }>;
  };
  socialLinks: {
    instagram: string;
    facebook: string;
    tiktok: string;
    youtube: string;
  };
}

export interface AdminAnalytics {
  kpis: {
    totalRevenue: number;
    ordersCount: number;
    totalCustomers: number;
    lowStockCount: number;
    activeProductsCount: number;
  };
  recentOrders: Order[];
  categorySales: Array<{ name: string; units_sold: number; revenue: number }>;
  topFabrics: Array<{ product_name: string; fabric_type: string; suits_sold: number; total_revenue: number }>;
}
