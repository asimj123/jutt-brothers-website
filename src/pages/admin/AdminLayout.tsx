import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Layers,
  FolderTree,
  ShoppingBag,
  Boxes,
  Ticket,
  Image as ImageIcon,
  Star,
  Settings,
  LogOut,
  Plus,
  Search,
  Printer,
  Compass,
  Edit,
  Trash2,
  Copy,
  CheckCircle2,
  AlertCircle,
  Truck,
  ExternalLink,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../utils/api';
import type {
  AdminAnalytics,
  Category,
  Collection,
  Coupon,
  HomepageBanner,
  Order,
  Product,
  Review,
  WebsiteSettings,
} from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ProductModal } from './ProductModal';

interface AdminLayoutProps {
  onNavigateHome: () => void;
}

export function AdminLayout({ onNavigateHome }: AdminLayoutProps) {
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'products'
    | 'categories'
    | 'orders'
    | 'inventory'
    | 'coupons'
    | 'cms'
    | 'reviews'
    | 'settings'
  >('dashboard');

  // Shared Data States
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [websiteSettings, setWebsiteSettings] = useState<WebsiteSettings | null>(null);

  // Modal / Drawer States
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Homepage Banner CMS
  const [editingBanner, setEditingBanner] = useState<HomepageBanner | null>(null);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [bannerDraft, setBannerDraft] = useState<HomepageBanner | null>(null);
  const [uploadedBannerImages, setUploadedBannerImages] = useState<{ name: string; url: string }[]>([]);
  const [deletedQuickBannerImages, setDeletedQuickBannerImages] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('jb_deleted_banner_assets') || '[]');
    } catch {
      return [];
    }
  });

  // Search & Filter within Admin
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);

  // Fast Stock Adjust Modal
  const [adjustingStockProduct, setAdjustingStockProduct] = useState<any | null>(null);
  const [stockDelta, setStockDelta] = useState<number>(10);
  const [stockReason, setStockReason] = useState('New Factory Roll Received');

  // New Coupon Form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [newCouponValue, setNewCouponValue] = useState(10);
  const [newCouponMin, setNewCouponMin] = useState(3000);

  // Settings State
  const [sitePhone, setSitePhone] = useState('');
  const [siteWhatsapp, setSiteWhatsapp] = useState('');
  const [customerServiceNumber, setCustomerServiceNumber] = useState('');
  const [siteEmail, setSiteEmail] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(true);
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(5000);
  const [flatDeliveryCharge, setFlatDeliveryCharge] = useState(250);
  const [bankAccountTitle, setBankAccountTitle] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIban, setBankIban] = useState('');

  // Password Rotation
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [emailSuccess, setEmailSuccess] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Toast notification
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Reload all admin data
  const loadAdminData = async () => {
    try {
      const [
        analyticsData,
        productsData,
        categoriesData,
        collectionsData,
        ordersData,
        inventoryData,
        couponsData,
        bannersData,
        reviewsData,
        settingsData,
        uploadedImagesData,
      ] = await Promise.all([
        apiRequest<AdminAnalytics>('/api/admin/analytics').catch(() => null),
        apiRequest<{ products: Product[] }>('/api/admin/products').catch(() => ({ products: [] })),
        apiRequest<{ categories: Category[] }>('/api/admin/categories').catch(() => ({ categories: [] })),
        apiRequest<{ collections: Collection[] }>('/api/admin/collections').catch(() => ({ collections: [] })),
        apiRequest<{ orders: Order[] }>('/api/admin/orders').catch(() => ({ orders: [] })),
        apiRequest<{ items: any[]; logs: any[] }>('/api/admin/inventory').catch(() => ({ items: [], logs: [] })),
        apiRequest<{ coupons: Coupon[] }>('/api/admin/coupons').catch(() => ({ coupons: [] })),
        apiRequest<{ banners: HomepageBanner[] }>('/api/admin/banners').catch(() => ({ banners: [] })),
        apiRequest<{ reviews: Review[] }>('/api/admin/reviews').catch(() => ({ reviews: [] })),
        apiRequest<{ settings: WebsiteSettings }>('/api/admin/settings').catch(() => null),
        apiRequest<{ files: { name: string; url: string }[] }>('/api/admin/banners/uploads/list').catch(() => ({ files: [] })),
      ]);

      if (analyticsData) setAnalytics(analyticsData);
      setProducts(productsData.products || []);
      setCategories(categoriesData.categories || []);
      setCollections(collectionsData.collections || []);
      setOrders(ordersData.orders || []);
      setInventoryItems(inventoryData.items || []);
      setCoupons(couponsData.coupons || []);
      setBanners(bannersData.banners || []);
      setReviews(reviewsData.reviews || []);
      setUploadedBannerImages(uploadedImagesData.files || []);

      if (settingsData?.settings) {
        setWebsiteSettings(settingsData.settings);
        setSitePhone(settingsData.settings.phone || '');
        setSiteWhatsapp(settingsData.settings.whatsapp || '');
        setCustomerServiceNumber(settingsData.settings.customerService || settingsData.settings.whatsapp || '');
        setSiteEmail(settingsData.settings.email || '');
        setSiteAddress(settingsData.settings.address || '');
        setAnnouncementText(settingsData.settings.announcementText || '');
        setAnnouncementEnabled(settingsData.settings.announcementEnabled);
        setFreeDeliveryThreshold(settingsData.settings.freeDeliveryThreshold);
        setFlatDeliveryCharge(settingsData.settings.flatDeliveryCharge);
        setBankAccountTitle(settingsData.settings.bankDetails?.accountTitle || '');
        setBankAccountNumber(settingsData.settings.bankDetails?.accountNumber || '');
        setBankIban(settingsData.settings.bankDetails?.iban || '');
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  useEffect(() => {
    if (activeTab === 'settings') return;
    const orderPolling = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadAdminData();
      }
    }, 10000);
    return () => window.clearInterval(orderPolling);
  }, [activeTab]);

  // Update order status & tracking
  const handleUpdateOrderStatus = async (
    orderId: number,
    status: string,
    courier?: string,
    trackingNum?: string
  ) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          orderStatus: status,
          trackingCourier: courier,
          trackingNumber: trackingNum,
        }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(res.order);
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to update order status', 'error');
    }
  };

  // Adjust stock
  const handleAdjustStock = async () => {
    if (!adjustingStockProduct || !stockDelta) return;
    try {
      await apiRequest(`/api/admin/inventory/${adjustingStockProduct.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ delta: stockDelta, reason: stockReason }),
      });
      setAdjustingStockProduct(null);
      loadAdminData();
    } catch (err: any) {
      showNotification(err.message || 'Failed to adjust stock', 'error');
    }
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await apiRequest<{ success: boolean; settings: WebsiteSettings }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          phone: sitePhone,
          whatsapp: siteWhatsapp,
          customerService: customerServiceNumber,
          email: siteEmail,
          address: siteAddress,
          announcementText,
          announcementEnabled,
          freeDeliveryThreshold: Number(freeDeliveryThreshold),
          flatDeliveryCharge: Number(flatDeliveryCharge),
          bankDetails: {
            bankName: 'Meezan Bank Limited',
            accountTitle: bankAccountTitle,
            accountNumber: bankAccountNumber,
            iban: bankIban,
            branchCode: '0284',
          },
        }),
      });
      showNotification('Website settings updated successfully.', 'success');
      if (response?.settings) {
        const saved = response.settings;
        setSitePhone(saved.phone || '');
        setSiteWhatsapp(saved.whatsapp || '');
        setCustomerServiceNumber(saved.customerService || saved.whatsapp || '');
        setSiteEmail(saved.email || '');
        setSiteAddress(saved.address || '');
        setAnnouncementText(saved.announcementText || '');
        setAnnouncementEnabled(saved.announcementEnabled);
        setFreeDeliveryThreshold(saved.freeDeliveryThreshold);
        setFlatDeliveryCharge(saved.flatDeliveryCharge);
        setBankAccountTitle(saved.bankDetails?.accountTitle || '');
        setBankAccountNumber(saved.bankDetails?.accountNumber || '');
        setBankIban(saved.bankDetails?.iban || '');
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to save settings', 'error');
    }
  };

  // Rotate Admin Password
  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess(false);
    try {
      await apiRequest('/api/auth/owner/change-email', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currentAdminPassword, newEmail: newAdminEmail }),
      });
      setEmailSuccess(true);
      setNewAdminEmail('');
      await loadAdminData();
      showNotification('Admin email updated successfully.', 'success');
    } catch (err: any) {
      setEmailError(err.message || 'Could not update admin email.');
    }
  };

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);
    try {
      await apiRequest('/api/auth/owner/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: currentAdminPassword,
          newPassword: newAdminPassword,
        }),
      });
      setPasswordSuccess(true);
      setCurrentAdminPassword('');
      setNewAdminPassword('');
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to rotate admin password');
    }
  };

  // Navigation Items
  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Fabrics & Images', icon: Layers, count: products.length },
    { id: 'categories', label: 'Categories & Weaves', icon: FolderTree },
    { id: 'orders', label: 'Customer Orders', icon: ShoppingBag, count: orders.length },
    { id: 'inventory', label: 'Inventory & Stock', icon: Boxes },
    { id: 'coupons', label: 'Coupons & Discounts', icon: Ticket },
    { id: 'cms', label: 'Homepage Banners', icon: ImageIcon },
    { id: 'reviews', label: 'Customer Reviews', icon: Star, count: reviews.length },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.fabricType.toLowerCase().includes(productSearch.toLowerCase())
  );

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.orderStatus !== orderStatusFilter) return false;
    if (orderSearch) {
      const q = orderSearch.toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q)
      );
    }
    return true;
  });

  const openNewCategory = () => {
    setEditingCategory({
      id: 0,
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      bannerUrl: '',
      sortOrder: categories.length,
      isActive: true,
      productCount: 0,
    });
    setIsCategoryModalOpen(true);
  };

  const openEditCategory = (category: Category) => {
    setEditingCategory({ ...category });
    setIsCategoryModalOpen(true);
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    try {
      const isNew = editingCategory.id === 0;
      const endpoint = isNew ? '/api/admin/categories' : `/api/admin/categories/${editingCategory.id}`;
      const response = await apiRequest<{ categories: Category[] }>(endpoint, {
        method: isNew ? 'POST' : 'PATCH',
        body: JSON.stringify({
          name: editingCategory.name,
          slug: editingCategory.slug,
          description: editingCategory.description,
          imageUrl: editingCategory.imageUrl,
          bannerUrl: editingCategory.bannerUrl,
          sortOrder: editingCategory.sortOrder,
          isActive: editingCategory.isActive,
        }),
      });
      setCategories(response.categories || []);
      setIsCategoryModalOpen(false);
      showNotification(isNew ? 'New category added.' : 'Category image and details saved.');
    } catch (err: any) {
      showNotification(err.message || 'Could not save category.', 'error');
    }
  };

  const uploadCategoryImage = async (file: File) => {
    if (!editingCategory) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      showNotification('Choose a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showNotification('Image exceeds the 10 MB limit.', 'error');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    try {
      const response = await apiRequest<{ imageUrl: string }>('/api/admin/banners/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setEditingCategory({ ...editingCategory, imageUrl: response.imageUrl });
      showNotification('Category image uploaded.');
    } catch (err: any) {
      showNotification(err.message || 'Could not upload category image.', 'error');
    }
  };

  const openNewBanner = () => {
    setEditingBanner(null);
    setBannerDraft({
      id: 0,
      eyebrow: "PREMIUM MEN'S FABRICS",
      heading: 'Timeless Elegance in Every Thread',
      subheading: 'Discover our finest collection of unstitched fabrics.',
      buttonText1: 'Shop Now',
      buttonLink1: '/shop',
      buttonText2: '',
      buttonLink2: '/shop',
      desktopImageUrl: '/assets/fabrics/jb_hero_banner.jpg',
      mobileImageUrl: '/assets/fabrics/jb_hero_banner.jpg',
      badgeText: '',
      desktopPosition: '50% 50%',
      mobilePosition: '50% 50%',
      desktopZoom: 1,
      mobileZoom: 1,
      overlayOpacity: 35,
      sortOrder: banners.length,
      isActive: true,
    });
    setIsBannerModalOpen(true);
  };

  const openEditBanner = (banner: HomepageBanner) => {
    setEditingBanner(banner);
    setBannerDraft({ ...banner });
    setIsBannerModalOpen(true);
  };

  const uploadBannerImage = async (
    file: File,
    field: 'desktopImageUrl' | 'mobileImageUrl',
    addAsBanner = false
  ) => {
    if (!bannerDraft) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      showNotification('Choose a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showNotification('Image exceeds the 10 MB limit.', 'error');
      return;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    try {
      const response = await apiRequest<{ imageUrl: string }>('/api/admin/banners/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setBannerDraft({
        ...bannerDraft,
        desktopImageUrl: response.imageUrl,
        mobileImageUrl: response.imageUrl,
      });
      await refreshUploadedBannerImages();
      if (addAsBanner) {
        await apiRequest('/api/admin/banners', {
          method: 'POST',
          body: JSON.stringify({
            eyebrow: "PREMIUM PAKISTANI FABRICS",
            heading: 'Style with Premium Fabrics',
            subheading: 'Boski • Cotton • Wash & Wear • and More...',
            buttonText1: 'Shop Now',
            buttonLink1: '/shop',
            desktopImageUrl: response.imageUrl,
            mobileImageUrl: response.imageUrl,
            sortOrder: banners.length,
          }),
        });
        await loadAdminData();
        showNotification('Image uploaded and added to the homepage slider.', 'success');
      } else {
        showNotification('Image added to desktop and mobile banner previews.', 'success');
      }
    } catch (err: any) {
      showNotification(err.message || 'Could not upload banner image.', 'error');
    }
  };

  const refreshUploadedBannerImages = async () => {
    try {
      const response = await apiRequest<{ files: { name: string; url: string }[] }>('/api/admin/banners/uploads/list');
      setUploadedBannerImages(response.files || []);
    } catch {
      setUploadedBannerImages([]);
    }
  };

  const deleteBannerImage = async (image: { name: string; url: string }) => {
    if (!window.confirm(`Delete this image (${image.name})?`)) return;

    try {
      if (image.url.startsWith('/uploads/')) {
        await apiRequest<{ success: boolean }>(`/api/admin/banners/uploads/${encodeURIComponent(image.name)}`, {
          method: 'DELETE',
        });
        await refreshUploadedBannerImages();
      } else {
        await apiRequest<{ success: boolean }>(`/api/admin/banners/assets/${encodeURIComponent(image.name)}`, {
          method: 'DELETE',
        });
        setDeletedQuickBannerImages((current) => {
          const next = [...current, image.url];
          localStorage.setItem('jb_deleted_banner_assets', JSON.stringify(next));
          return next;
        });
      }
      if (bannerDraft?.desktopImageUrl === image.url) {
        setBannerDraft({ ...bannerDraft, desktopImageUrl: '' });
      }
      if (bannerDraft?.mobileImageUrl === image.url) {
        setBannerDraft({ ...bannerDraft, mobileImageUrl: '' });
      }
      showNotification('Banner image deleted.');
    } catch (err: any) {
      showNotification(err.message || 'Could not delete uploaded image.', 'error');
    }
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerDraft) return;

    try {
      const payload = {
        ...bannerDraft,
        mobileImageUrl: bannerDraft.mobileImageUrl || bannerDraft.desktopImageUrl,
      };
      const response = editingBanner
        ? await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${editingBanner.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await apiRequest<{ banners: HomepageBanner[] }>('/api/admin/banners', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      setBanners(response.banners || []);
      setIsBannerModalOpen(false);
      setEditingBanner(null);
      setBannerDraft(null);
      showNotification(editingBanner ? 'Homepage banner updated.' : 'Homepage banner added.');
    } catch (err: any) {
      showNotification(err.message || 'Could not save the banner.', 'error');
    }
  };

  const deleteBanner = async (banner: HomepageBanner) => {
    if (!window.confirm(`Delete the banner "${banner.heading}"?`)) return;
    try {
      const response = await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${banner.id}`, {
        method: 'DELETE',
      });
      setBanners(response.banners || []);
      showNotification('Homepage banner deleted.');
    } catch (err: any) {
      showNotification(err.message || 'Could not delete the banner.', 'error');
    }
  };

  const toggleBannerActive = async (banner: HomepageBanner) => {
    try {
      const response = await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${banner.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !banner.isActive }),
      });
      setBanners(response.banners || []);
      showNotification(banner.isActive ? 'Banner hidden from storefront.' : 'Banner activated.');
    } catch (err: any) {
      showNotification(err.message || 'Could not update banner status.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] flex text-left font-sans">
      {/* Sidebar (Deep Navy) */}
      <aside className="w-64 bg-[#17263D] text-[#EEE9DF] flex flex-col justify-between p-5 border-r border-[#B99A63]/30 shrink-0">
        <div className="space-y-6">
          <div className="pb-4 border-b border-white/10">
            <BrandLogo variant="horizontal" theme="light" size="sm" />
            <div className="mt-2 text-[10px] uppercase font-bold tracking-[0.2em] text-[#B99A63]">
              Admin Control Center
            </div>
          </div>

          <nav className="space-y-1 text-xs">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-all ${
                    isActive
                      ? 'bg-[#B99A63] text-[#17263D] font-bold shadow-md'
                      : 'text-[#C8BCA8] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive ? 'bg-[#17263D] text-[#B99A63]' : 'bg-white/10 text-white'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer info & Logout */}
        <div className="pt-4 border-t border-white/10 space-y-2 text-xs">
          <div className="text-[11px] text-[#A0988A] truncate">
            Logged in: <strong className="text-white">{user?.email}</strong>
          </div>
          <button
            onClick={onNavigateHome}
            className="w-full text-left py-1 text-xs text-[#B99A63] hover:underline flex items-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Customer Storefront</span>
          </button>
          <button
            onClick={async () => {
              await logout();
              onNavigateHome();
            }}
            className="w-full text-left py-1 text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace Area */}
      <main className="flex-1 p-6 sm:p-10 overflow-y-auto max-h-screen">
        {/* 1. DASHBOARD VIEW */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#17263D]">
                  Control Center Overview
                </h1>
                <p className="text-xs text-[#736B5E] mt-0.5">
                  Real-time fabric sales, low-stock alerts, and pending customer dispatches.
                </p>
              </div>
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="btn-gold text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm font-bold uppercase tracking-wider"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Fabric (+)</span>
              </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm">
                <span className="text-[11px] uppercase font-bold tracking-wider text-[#A0988A] block">
                  Total Fabric Revenue
                </span>
                <span className="font-serif text-2xl sm:text-3xl font-bold text-[#17263D] mt-1 block">
                  {formatPkr(analytics?.kpis.totalRevenue || 0)}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold mt-1 block">
                  From completed orders
                </span>
              </div>

              <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm">
                <span className="text-[11px] uppercase font-bold tracking-wider text-[#A0988A] block">
                  Total Orders
                </span>
                <span className="font-serif text-2xl sm:text-3xl font-bold text-[#17263D] mt-1 block">
                  {analytics?.kpis.ordersCount || 0}
                </span>
                <span className="text-[10px] text-[#736B5E] mt-1 block">Nationwide deliveries</span>
              </div>

              <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm">
                <span className="text-[11px] uppercase font-bold tracking-wider text-[#A0988A] block">
                  Active Fabrics Online
                </span>
                <span className="font-serif text-2xl sm:text-3xl font-bold text-[#17263D] mt-1 block">
                  {analytics?.kpis.activeProductsCount || products.length}
                </span>
                <span className="text-[10px] text-[#736B5E] mt-1 block">Listed on storefront</span>
              </div>

              <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm">
                <span className="text-[11px] uppercase font-bold tracking-wider text-[#A0988A] block">
                  Low Stock Warning
                </span>
                <span
                  className={`font-serif text-2xl sm:text-3xl font-bold mt-1 block ${
                    (analytics?.kpis.lowStockCount || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {analytics?.kpis.lowStockCount || 0}
                </span>
                <span className="text-[10px] text-[#736B5E] mt-1 block">Suits with &le; 10 units</span>
              </div>
            </div>

            {/* Recent Orders Overview */}
            <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EEE9DF]">
                <h3 className="font-serif text-base font-bold text-[#17263D]">
                  Recent Customer Orders
                </h3>
                <button
                  onClick={() => setActiveTab('orders')}
                  className="text-xs text-[#B99A63] hover:underline font-semibold"
                >
                  View All Orders &rarr;
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-[#EEE9DF] text-[#A0988A] uppercase tracking-wider text-[10px]">
                      <th className="py-2.5">Order #</th>
                      <th>Customer</th>
                      <th>City</th>
                      <th>Suits</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEE9DF]">
                    {orders.slice(0, 6).map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#F8F5EF]/50">
                        <td className="py-3 font-mono font-bold text-[#17263D]">{ord.orderNumber}</td>
                        <td className="font-medium text-[#17263D]">{ord.customerName}</td>
                        <td className="text-[#736B5E]">{ord.shippingCity}</td>
                        <td className="text-[#736B5E]">{ord.items.length} suit(s)</td>
                        <td className="font-bold text-[#17263D]">{formatPkr(ord.totalAmount)}</td>
                        <td>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#17263D] text-[#B99A63]">
                            {ord.orderStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => setSelectedOrder(ord)}
                            className="text-xs text-[#B99A63] font-semibold hover:underline"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCTS & IMAGE MANAGER (WITH PLUS BUTTON) */}
        {activeTab === 'products' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-2xl font-bold text-[#17263D]">
                  Fabric Catalog & Image Manager
                </h1>
                <p className="text-xs text-[#736B5E]">
                  Manage prices, descriptions, colors, and unlimited photos using the PLUS (+) button.
                </p>
              </div>
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="btn-gold text-xs py-2.5 px-4 flex items-center gap-2 shadow-sm font-bold uppercase tracking-wider"
              >
                <Plus className="w-4 h-4" />
                <span>Add Fabric Product (+)</span>
              </button>
            </div>

            {/* Filter / Search Bar */}
            <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-[#EEE9DF]">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search by fabric name, SKU, or type..."
                  className="w-full text-xs p-2 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded focus:outline-none"
                />
                <Search className="w-4 h-4 text-[#A0988A] absolute left-2.5 top-2.5" />
              </div>
              <span className="text-xs text-[#736B5E] shrink-0">
                {filteredProducts.length} of {products.length} fabrics
              </span>
            </div>

            {/* Products Table */}
            <div className="bg-white rounded-2xl border border-[#EEE9DF] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8F5EF] text-[#A0988A] uppercase tracking-wider text-[10px] border-b border-[#EEE9DF]">
                    <tr>
                      <th className="p-3">Photo</th>
                      <th>Fabric Name</th>
                      <th>SKU</th>
                      <th>Type</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Images Count</th>
                      <th>Status</th>
                      <th className="text-right pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEE9DF]">
                    {filteredProducts.map((p) => {
                      const primary = p.images?.find((img) => img.isPrimary) || p.images?.[0];
                      return (
                        <tr key={p.id} className="hover:bg-[#F8F5EF]/50">
                          <td className="p-3">
                            <img
                              src={primary?.imageUrl}
                              alt=""
                              className="w-12 h-14 object-cover rounded border border-[#EEE9DF] bg-white"
                            />
                          </td>
                          <td>
                            <div className="font-bold text-[#17263D]">{p.name}</div>
                            <span className="text-[10px] text-[#A0988A]">{p.suitLength}</span>
                          </td>
                          <td className="font-mono text-[#736B5E]">{p.sku}</td>
                          <td>{p.fabricType}</td>
                          <td className="font-bold text-[#17263D]">{formatPkr(p.price)}</td>
                          <td>
                            <span
                              className={`font-bold ${
                                p.stockQuantity <= 10 ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {p.stockQuantity} suits
                            </span>
                          </td>
                          <td>
                            <span className="px-2 py-0.5 rounded bg-[#F8F5EF] text-[11px] font-bold text-[#17263D]">
                              {p.images?.length || 0} photos
                            </span>
                          </td>
                          <td>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                p.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-gray-200 text-gray-700'
                              }`}
                            >
                              {p.isActive ? 'Active' : 'Draft'}
                            </span>
                          </td>
                          <td className="text-right pr-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => {
                                  setEditingProduct(p);
                                  setIsProductModalOpen(true);
                                }}
                                className="p-1.5 rounded hover:bg-[#F8F5EF] text-[#17263D] hover:text-[#B99A63]"
                                title="Edit fabric & upload images"
                              >
                                <Edit className="w-4 h-4" />
                              </button>

                              <button
                                onClick={async () => {
                                  if (confirm(`Duplicate "${p.name}"?`)) {
                                    await apiRequest(`/api/admin/products/${p.id}/duplicate`, {
                                      method: 'POST',
                                    });
                                    loadAdminData();
                                  }
                                }}
                                className="p-1.5 rounded hover:bg-[#F8F5EF] text-[#736B5E]"
                                title="Duplicate fabric"
                              >
                                <Copy className="w-4 h-4" />
                              </button>

                              <button
                                onClick={async () => {
                                  if (confirm(`Delete "${p.name}"? This cannot be undone.`)) {
                                    await apiRequest(`/api/admin/products/${p.id}`, {
                                      method: 'DELETE',
                                    });
                                    loadAdminData();
                                  }
                                }}
                                className="p-1.5 rounded hover:bg-[#F8F5EF] text-red-600 hover:text-red-700"
                                title="Delete fabric"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. CATEGORIES & COLLECTIONS */}
        {activeTab === 'categories' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-serif text-2xl font-bold text-[#17263D]">
                  Categories & Collections
                </h1>
              <p className="text-xs text-[#736B5E]">
                All category cards and collections rendered dynamically on the storefront.
              </p>
              </div>
              <button type="button" onClick={openNewCategory} className="btn-gold inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider">
                <Plus className="w-4 h-4" /> Add Category
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {categories.filter((c) => c.isActive).map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-xl border border-[#EEE9DF] overflow-hidden shadow-sm flex flex-col justify-between"
                >
                  <img src={c.imageUrl} alt="" className="w-full h-40 object-cover" />
                  <div className="p-4 space-y-2">
                    <h3 className="font-serif text-base font-bold text-[#17263D]">{c.name}</h3>
                    <p className="text-xs text-[#736B5E] line-clamp-2">{c.description}</p>
                    <div className="pt-2 flex items-center justify-between text-xs text-[#B99A63] font-semibold border-t border-[#EEE9DF]">
                      <span>{c.productCount} Suits Listed</span>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => openEditCategory(c)} className="inline-flex items-center gap-1 text-[#17263D] hover:text-[#B99A63]">
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete category "${c.name}"?`)) return;
                            try {
                              const response = await apiRequest<{ categories: Category[] }>(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                              setCategories(response.categories || []);
                              showNotification('Category deleted.', 'success');
                            } catch (err: any) {
                              showNotification(err.message || 'Could not delete category.', 'error');
                            }
                          }}
                          className="inline-flex items-center gap-1 text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. ORDERS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-2xl font-bold text-[#17263D]">
                  Customer Orders & Logistics
                </h1>
                <p className="text-xs text-[#736B5E]">
                  Dispatch parcels, assign TCS/Leopards tracking numbers, and print receipts.
                </p>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-3 rounded-xl border border-[#EEE9DF]">
              <div className="relative flex-1 w-full">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search by Order #, Customer Name, or Mobile..."
                  className="w-full text-xs p-2 pl-8 bg-[#F8F5EF] border border-[#EEE9DF] rounded focus:outline-none"
                />
                <Search className="w-4 h-4 text-[#A0988A] absolute left-2.5 top-2.5" />
              </div>

              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="text-xs bg-[#F8F5EF] border border-[#EEE9DF] rounded p-2 text-[#17263D] font-medium"
              >
                <option value="all">All Statuses ({orders.length})</option>
                <option value="placed">Placed</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing (Cutting/Packing)</option>
                <option value="dispatched">Dispatched to Courier</option>
                <option value="shipped">In Transit</option>
                <option value="delivered">Delivered</option>
              </select>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={selectedOrderIds.length === 0}
                className="text-xs px-3 py-2 rounded border border-[#DDD5CA] text-[#17263D] disabled:opacity-40"
              >
                Print Selected ({selectedOrderIds.length})
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (selectedOrderIds.length === 0) return;
                  if (!window.confirm(`Delete ${selectedOrderIds.length} selected order(s)? This cannot be undone.`)) return;
                  try {
                    const response = await apiRequest<{ success: boolean; deleted: number }>(
                      '/api/admin/orders/bulk-delete',
                      {
                        method: 'POST',
                        body: JSON.stringify({ orderIds: selectedOrderIds }),
                      }
                    );
                    setOrders((current) => current.filter((order) => !selectedOrderIds.includes(order.id)));
                    setSelectedOrderIds([]);
                    await loadAdminData();
                    showNotification(`${response.deleted} order(s) deleted successfully.`, 'success');
                  } catch (err: any) {
                    showNotification(err.message || 'Could not delete selected orders.', 'error');
                  }
                }}
                disabled={selectedOrderIds.length === 0}
                className="text-xs px-3 py-2 rounded border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40"
              >
                Delete Selected ({selectedOrderIds.length})
              </button>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-2xl border border-[#EEE9DF] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8F5EF] text-[#A0988A] uppercase tracking-wider text-[10px] border-b border-[#EEE9DF]">
                    <tr>
                      <th className="p-3">
                        <input
                          type="checkbox"
                          aria-label="Select all orders"
                          checked={filteredOrders.length > 0 && filteredOrders.every((ord) => selectedOrderIds.includes(ord.id))}
                          onChange={(e) => setSelectedOrderIds(e.target.checked ? filteredOrders.map((ord) => ord.id) : [])}
                        />
                      </th>
                      <th>Order Reference</th>
                      <th>Customer Details</th>
                      <th>City</th>
                      <th>Fabrics</th>
                      <th>Total Amount</th>
                      <th>Payment</th>
                      <th>Order Status</th>
                      <th className="text-right pr-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEE9DF]">
                    {filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#F8F5EF]/50">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={selectedOrderIds.includes(ord.id)}
                            onChange={(e) => setSelectedOrderIds((current) => e.target.checked ? [...current, ord.id] : current.filter((id) => id !== ord.id))}
                            aria-label={`Select order ${ord.orderNumber}`}
                          />
                        </td>
                        <td>
                          <span className="font-mono font-bold text-[#17263D] block">{ord.orderNumber}</span>
                          <span className="text-[10px] text-[#A0988A]">{ord.createdAt?.slice(0, 10)}</span>
                        </td>
                        <td>
                          <div className="font-semibold text-[#17263D]">{ord.customerName}</div>
                          <span className="text-[11px] text-[#736B5E]">{ord.customerPhone}</span>
                        </td>
                        <td className="text-[#736B5E]">{ord.shippingCity}</td>
                        <td className="text-[#736B5E]">{ord.items.length} suit(s)</td>
                        <td className="font-bold text-[#17263D]">{formatPkr(ord.totalAmount)}</td>
                        <td>
                          <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-800">
                            {ord.paymentMethod}
                          </span>
                        </td>
                        <td>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#17263D] text-[#B99A63]">
                            {ord.orderStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="text-right pr-4">
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedOrder(ord)}
                              className="btn-gold text-[10px] py-1 px-3 shadow-sm font-bold uppercase"
                            >
                              Update
                            </button>
                            <button
                              onClick={async () => {
                                if (!window.confirm(`Delete order ${ord.orderNumber}?`)) return;
                                try {
                                  await apiRequest(`/api/admin/orders/${ord.id}`, { method: 'DELETE' });
                                  setOrders((current) => current.filter((order) => order.id !== ord.id));
                                  setSelectedOrderIds((current) => current.filter((id) => id !== ord.id));
                                  await loadAdminData();
                                  showNotification(`Order ${ord.orderNumber} deleted successfully.`, 'success');
                                } catch (err: any) {
                                  showNotification(err.message || 'Could not delete order.', 'error');
                                }
                              }}
                              className="p-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50"
                              title="Delete order"
                              aria-label="Delete order"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. INVENTORY & STOCK MANAGEMENT */}
        {activeTab === 'inventory' && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#17263D]">Inventory & Stock Levels</h1>
              <p className="text-xs text-[#736B5E]">
                Automatic stock deduction on orders. Adjust stock quantities manually with reasons.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#EEE9DF] shadow-sm overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8F5EF] text-[#A0988A] uppercase tracking-wider text-[10px] border-b border-[#EEE9DF]">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th>Fabric Name</th>
                    <th>Category</th>
                    <th>Current Stock</th>
                    <th>Status</th>
                    <th className="text-right pr-4">Manual Adjustment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEE9DF]">
                  {inventoryItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8F5EF]/50">
                      <td className="p-3 font-mono text-[#736B5E]">{item.sku}</td>
                      <td className="font-bold text-[#17263D]">{item.name}</td>
                      <td className="text-[#736B5E]">{item.category_name}</td>
                      <td>
                        <span className="font-serif font-bold text-sm text-[#17263D]">
                          {item.stock_quantity} suits
                        </span>
                      </td>
                      <td>
                        {item.stock_quantity <= 10 ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                            Low Stock
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                            Ample Stock
                          </span>
                        )}
                      </td>
                      <td className="text-right pr-4">
                        <button
                          onClick={() => {
                            setAdjustingStockProduct(item);
                            setStockDelta(10);
                          }}
                          className="btn-navy text-[10px] py-1 px-3"
                        >
                          Adjust Quantity (+/-)
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. COUPONS & DISCOUNTS */}
        {activeTab === 'coupons' && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#17263D]">Coupons & Vouchers</h1>
              <p className="text-xs text-[#736B5E]">
                Create promotional discount codes for Eid specials and VIP gentlemen.
              </p>
            </div>

            {/* Create Coupon Form */}
            <div className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-4">
              <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider">
                Create New Coupon Code
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Coupon Code</label>
                  <input
                    type="text"
                    required
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="e.g. EID1000"
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Type</label>
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as any)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed PKR (Rs.)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Discount Value</label>
                  <input
                    type="number"
                    required
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Min Order Amount (Rs.)</label>
                  <input
                    type="number"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={async () => {
                    if (!newCouponCode.trim()) return;
                    await apiRequest('/api/admin/coupons', {
                      method: 'POST',
                      body: JSON.stringify({
                        code: newCouponCode,
                        discountType: newCouponType,
                        discountValue: newCouponValue,
                        minOrderAmount: newCouponMin,
                      }),
                    });
                    setNewCouponCode('');
                    loadAdminData();
                  }}
                  className="btn-gold text-xs py-2 px-5 font-bold uppercase tracking-wider"
                >
                  Create Coupon
                </button>
              </div>
            </div>

            {/* Coupons Table */}
            <div className="bg-white rounded-2xl border border-[#EEE9DF] shadow-sm overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8F5EF] text-[#A0988A] uppercase tracking-wider text-[10px] border-b border-[#EEE9DF]">
                  <tr>
                    <th className="p-3">Coupon Code</th>
                    <th>Discount</th>
                    <th>Min Order</th>
                    <th>Used Count</th>
                    <th>Status</th>
                    <th className="text-right pr-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEE9DF]">
                  {coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8F5EF]/50">
                      <td className="p-3 font-mono font-bold text-[#17263D]">{c.code}</td>
                      <td>
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}% Off`
                          : formatPkr(c.discountValue)}
                      </td>
                      <td>{formatPkr(c.minOrderAmount)}</td>
                      <td>{c.usedCount} uses</td>
                      <td>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Active
                        </span>
                      </td>
                      <td className="text-right pr-4">
                        <button
                          onClick={async () => {
                            if (confirm(`Delete coupon ${c.code}?`)) {
                              await apiRequest(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                              loadAdminData();
                            }
                          }}
                          className="p-1 text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. HOMEPAGE CMS */}
        {activeTab === 'cms' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="font-serif text-2xl font-bold text-[#17263D]">
                  Homepage Campaign Hero Banners
                </h1>
                <p className="text-xs text-[#736B5E]">
                  Add, edit, activate, or remove homepage banners and their images and text.
                </p>
              </div>
              <button onClick={openNewBanner} className="btn-gold inline-flex items-center gap-2 text-xs py-2.5 px-5 font-bold uppercase tracking-wider">
                <Plus className="w-4 h-4" />
                Add Banner
              </button>
            </div>

            <div className="space-y-4">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm flex flex-col md:flex-row gap-6 items-center"
                >
                  <img
                    src={b.desktopImageUrl}
                    alt=""
                    className="w-full md:w-64 h-36 object-cover rounded-xl border border-[#EEE9DF]"
                  />
                  <div className="flex-1 space-y-2">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-[#B99A63]">
                      {b.eyebrow}
                    </span>
                    <h3 className="font-serif text-lg font-bold text-[#17263D]">{b.heading}</h3>
                    <p className="text-xs text-[#736B5E]">{b.subheading}</p>
                    <div className="pt-2 flex flex-wrap gap-3 text-xs">
                      <span className="px-2 py-1 bg-[#F8F5EF] rounded font-medium">
                        Button 1: {b.buttonText1} ({b.buttonLink1})
                      </span>
                      {b.buttonText2 && (
                        <span className="px-2 py-1 bg-[#F8F5EF] rounded font-medium">
                          Button 2: {b.buttonText2} ({b.buttonLink2})
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-3">
                      <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${b.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                        {b.isActive ? 'Active' : 'Hidden'}
                      </span>
                      <button onClick={() => openEditBanner(b)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#DDD5CA] text-[#17263D] hover:border-[#B99A63]">
                        <Edit className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button onClick={() => toggleBannerActive(b)} className="px-3 py-1.5 rounded border border-[#DDD5CA] text-[#17263D] hover:border-[#B99A63]">
                        {b.isActive ? 'Hide' : 'Activate'}
                      </button>
                      <button onClick={() => deleteBanner(b)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50">
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. CUSTOMER REVIEWS */}
        {activeTab === 'reviews' && (
          <div className="space-y-6 animate-fadeIn">
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#17263D]">Customer Reviews</h1>
              <p className="text-xs text-[#736B5E]">
                Approve, reject, or feature client reviews on the homepage.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-[#B99A63]">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="text-[10px] text-[#A0988A]">{r.createdAt?.slice(0, 10)}</span>
                  </div>
                  <p className="text-xs text-[#252525] italic leading-relaxed">"{r.reviewText}"</p>
                  <div className="pt-2 border-t border-[#EEE9DF] flex items-center justify-between text-xs">
                    <div>
                      <strong className="text-[#17263D]">{r.userName}</strong>
                      <span className="text-[#A0988A] block text-[10px]">
                        {r.userCity} • {r.productName}
                      </span>
                    </div>
                    <button
                      onClick={async () => {
                        await apiRequest(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                        loadAdminData();
                      }}
                      className="text-red-600 hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. SETTINGS & PASSWORD ROTATION */}
        {activeTab === 'settings' && (
          <div className="space-y-8 animate-fadeIn max-w-4xl">
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#17263D]">Website Settings</h1>
              <p className="text-xs text-[#736B5E]">
                Manage contact info, WhatsApp concierge, delivery threshold, bank details, and password.
              </p>
            </div>

            {/* General Settings */}
            <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-4 text-xs">
              <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-2 border-b border-[#EEE9DF]">
                Storefront & Logistics Configuration
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={sitePhone}
                    onChange={(e) => setSitePhone(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">WhatsApp Concierge</label>
                  <input
                    type="text"
                    value={siteWhatsapp}
                    onChange={(e) => setSiteWhatsapp(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Customer Service Number</label>
                  <input type="text" value={customerServiceNumber} onChange={(e) => setCustomerServiceNumber(e.target.value)} className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Store Email</label>
                  <input type="email" value={siteEmail} onChange={(e) => setSiteEmail(e.target.value)} className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Business Address</label>
                  <input type="text" value={siteAddress} onChange={(e) => setSiteAddress(e.target.value)} className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Free Delivery Threshold (Rs.)</label>
                  <input
                    type="number"
                    value={freeDeliveryThreshold}
                    onChange={(e) => setFreeDeliveryThreshold(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Flat Delivery Charge (Rs.)</label>
                  <input
                    type="number"
                    value={flatDeliveryCharge}
                    onChange={(e) => setFlatDeliveryCharge(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-semibold text-[#17263D] block mb-1">Top Announcement Bar Text</label>
                  <input
                    type="text"
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
              </div>

              <h4 className="font-serif text-xs font-bold text-[#17263D] uppercase tracking-wider pt-4 pb-1 border-b border-[#EEE9DF]">
                Bank Account Details (for Direct Transfer & JazzCash)
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Account Title</label>
                  <input
                    type="text"
                    value={bankAccountTitle}
                    onChange={(e) => setBankAccountTitle(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Account Number</label>
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">IBAN</label>
                  <input
                    type="text"
                    value={bankIban}
                    onChange={(e) => setBankIban(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button type="submit" className="btn-gold text-xs py-2 px-6 font-bold uppercase tracking-wider">
                  Save Store Settings
                </button>
              </div>
            </form>

            {/* Admin Email and Password */}
            <form onSubmit={handleChangeEmail} className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-4 text-xs">
              <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-2 border-b border-[#EEE9DF]">
                Admin Email Address
              </h3>
              {emailSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Admin email updated successfully.
                </div>
              )}
              {emailError && (
                <div className="p-3 bg-red-50 text-red-800 rounded flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" /> {emailError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Current Password</label>
                  <input type="password" required value={currentAdminPassword} onChange={(e) => setCurrentAdminPassword(e.target.value)} className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">New Admin Email</label>
                  <input type="email" required value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button type="submit" className="btn-navy text-xs py-2 px-6 font-bold uppercase tracking-wider">Update Admin Email</button>
              </div>
            </form>

            {/* Admin Password Rotation */}
            <form onSubmit={handleRotatePassword} className="bg-white rounded-2xl border border-[#EEE9DF] p-6 shadow-sm space-y-4 text-xs">
              <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-2 border-b border-[#EEE9DF]">
                Admin Password Rotation
              </h3>

              {passwordSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Admin password rotated successfully.</span>
                </div>
              )}
              {passwordError && (
                <div className="p-3 bg-red-50 text-red-800 rounded text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-red-700" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currentAdminPassword}
                    onChange={(e) => setCurrentAdminPassword(e.target.value)}
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#17263D] block mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button type="submit" className="btn-navy text-xs py-2 px-6 font-bold uppercase tracking-wider">
                  Update Admin Password
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {isCategoryModalOpen && editingCategory && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div onClick={() => setIsCategoryModalOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <form onSubmit={saveCategory} className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#EEE9DF]">
              <h3 className="font-serif text-xl font-bold text-[#17263D]">{editingCategory.id === 0 ? 'Add Category' : 'Edit Category'}</h3>
              <button type="button" onClick={() => setIsCategoryModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-[#17263D]">Category Name</span>
              <input value={editingCategory.name} onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })} className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#17263D]">Category Slug</span>
              <input value={editingCategory.slug} onChange={(e) => setEditingCategory({ ...editingCategory, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })} placeholder="e.g. summer-cotton" className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#17263D]">Description</span>
              <textarea value={editingCategory.description} onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })} rows={3} className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded" />
            </label>
            <div className="space-y-2">
              <span className="font-semibold text-[#17263D]">Category Image</span>
              {editingCategory.imageUrl ? (
                <img src={editingCategory.imageUrl} alt={editingCategory.name} className="w-full h-48 object-cover rounded-lg border border-[#EEE9DF]" />
              ) : (
                <div className="w-full h-48 rounded-lg border border-dashed border-[#DDD5CA] bg-[#F8F5EF] flex items-center justify-center text-[#A0988A]">Choose a category image</div>
              )}
              <label className="block">
                <span className="btn-gold inline-flex items-center gap-2 px-4 py-2 cursor-pointer font-bold">Upload / Replace Image</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadCategoryImage(file); e.currentTarget.value = ''; }} />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsCategoryModalOpen(false)} className="px-4 py-2 border border-[#DDD5CA] rounded">Cancel</button>
              <button type="submit" className="btn-gold px-5 py-2 font-bold">{editingCategory.id === 0 ? 'Add Category' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Product Add/Edit Modal */}
      {isProductModalOpen && (
        <ProductModal
          product={editingProduct}
          categories={categories}
          collections={collections}
          onClose={() => setIsProductModalOpen(false)}
          onSaved={() => {
            setIsProductModalOpen(false);
            loadAdminData();
          }}
        />
      )}

      {/* Order Status & Tracking Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div onClick={() => setSelectedOrder(null)} className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white shadow-2xl p-6 overflow-y-auto space-y-6 text-left">
              <div className="flex items-center justify-between pb-3 border-b border-[#EEE9DF]">
                <div>
                  <span className="text-[10px] text-[#A0988A] uppercase tracking-wider">Managing Consignment</span>
                  <h3 className="font-serif text-lg font-bold text-[#17263D]">{selectedOrder.orderNumber}</h3>
                </div>
                <button onClick={() => setSelectedOrder(null)} className="p-1 rounded-full text-[#736B5E]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status Updater */}
              <div className="space-y-3 p-4 bg-[#F8F5EF] rounded-xl border border-[#EEE9DF] text-xs">
                <label className="font-bold text-[#17263D] block">Update Order Status</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'placed', label: 'Placed' },
                    { id: 'confirmed', label: 'Confirmed' },
                    { id: 'processing', label: 'Processing' },
                    { id: 'dispatched', label: 'Dispatched' },
                    { id: 'shipped', label: 'In Transit' },
                    { id: 'delivered', label: 'Delivered' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      onClick={() => handleUpdateOrderStatus(selectedOrder.id, st.id)}
                      className={`p-2 rounded font-bold text-center border transition-all ${
                        selectedOrder.orderStatus === st.id
                          ? 'bg-[#17263D] text-[#B99A63] border-[#17263D]'
                          : 'bg-white border-[#EEE9DF] text-[#4A4A4A] hover:bg-[#B99A63]/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Courier Tracking Inputs */}
              <div className="space-y-3 text-xs">
                <label className="font-bold text-[#17263D] block">Courier & Consignment Number</label>
                <input
                  type="text"
                  defaultValue={selectedOrder.trackingCourier || 'TCS Express'}
                  id="courier-name-input"
                  placeholder="Courier (e.g. TCS / Leopards)"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
                <input
                  type="text"
                  defaultValue={selectedOrder.trackingNumber || ''}
                  id="courier-tracking-input"
                  placeholder="Consignment Tracking # (e.g. 74829105)"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-mono"
                />
                <button
                  onClick={() => {
                    const c = (document.getElementById('courier-name-input') as HTMLInputElement)?.value;
                    const t = (document.getElementById('courier-tracking-input') as HTMLInputElement)?.value;
                    handleUpdateOrderStatus(selectedOrder.id, selectedOrder.orderStatus, c, t);
                    showNotification('Consignment and tracking updated successfully.', 'success');
                  }}
                  className="btn-navy text-xs py-2 w-full font-bold uppercase"
                >
                  Save Courier Tracking
                </button>
              </div>

              {/* Destination & Items details */}
              <div className="space-y-3 text-xs pt-4 border-t border-[#EEE9DF]">
                <h4 className="font-bold text-[#17263D]">Order & Customer Details</h4>
                <div className="p-3 bg-[#F8F5EF] rounded text-[#736B5E] space-y-2">
                  <div className="flex justify-between gap-3">
                    <span>Order Number</span>
                    <strong className="font-mono text-[#17263D]">{selectedOrder.orderNumber}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Customer</span>
                    <strong className="text-[#17263D] text-right">{selectedOrder.customerName}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Phone</span>
                    <strong className="text-[#17263D]">{selectedOrder.customerPhone || 'Not provided'}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Email</span>
                    <strong className="text-[#17263D] break-all text-right">{selectedOrder.customerEmail || 'Not provided'}</strong>
                  </div>
                  <div className="pt-2 border-t border-[#EEE9DF]">
                    <strong className="text-[#17263D] block">Shipping Address</strong>
                    <div>{selectedOrder.shippingAddress || 'Not provided'}</div>
                    <div>
                      {[selectedOrder.shippingCity, selectedOrder.shippingProvince, selectedOrder.shippingPostalCode].filter(Boolean).join(', ')}
                    </div>
                  </div>
                  <div className="flex justify-between gap-3 pt-2 border-t border-[#EEE9DF]">
                    <span>Payment</span>
                    <strong className="text-[#17263D] uppercase">{selectedOrder.paymentMethod} • {selectedOrder.paymentStatus}</strong>
                  </div>
                </div>

                <h4 className="font-bold text-[#17263D]">Enclosed Fabrics</h4>
                <div className="space-y-1.5">
                  {selectedOrder.items.map((it) => (
                    <div key={it.id} className="flex justify-between p-2 rounded bg-[#F8F5EF]">
                      <div>
                        <span className="font-bold text-[#17263D] block">{it.productName}</span>
                        <span className="text-[10px] text-[#736B5E]">Color: {it.colorName} • Qty: {it.quantity}</span>
                      </div>
                      <span className="font-bold text-[#17263D]">{formatPkr(it.totalPrice)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between font-bold text-sm text-[#17263D] pt-2 border-t border-[#EEE9DF]">
                  <span>Total Amount</span>
                  <span>{formatPkr(selectedOrder.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustingStockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setAdjustingStockProduct(null)} className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative bg-white rounded-xl max-w-sm w-full p-6 space-y-4 shadow-xl z-10 text-left text-xs">
            <h3 className="font-serif text-base font-bold text-[#17263D]">
              Adjust Stock: {adjustingStockProduct.name}
            </h3>
            <p className="text-[#736B5E]">
              Current stock: <strong>{adjustingStockProduct.stock_quantity} suits</strong>.
            </p>

            <div>
              <label className="font-semibold block mb-1">Stock Delta (+ or - suits)</label>
              <input
                type="number"
                value={stockDelta}
                onChange={(e) => setStockDelta(Number(e.target.value))}
                className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Reason for Adjustment</label>
              <input
                type="text"
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setAdjustingStockProduct(null)} className="px-3 py-1.5 text-[#736B5E]">
                Cancel
              </button>
              <button onClick={handleAdjustStock} className="btn-gold text-xs py-1.5 px-4 font-bold">
                Apply Stock Adjustment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-md shadow-2xl text-xs sm:text-sm font-semibold flex items-center gap-2 border transition-all animate-bounce ${
            notification.type === 'success'
              ? 'bg-[#17263D] text-[#EEE9DF] border-[#B99A63]'
              : 'bg-rose-900 text-white border-rose-700'
          }`}
        >
          <span>{notification.message}</span>
        </div>
      )}

      {/* Homepage Banner Add/Edit Modal */}
      {isBannerModalOpen && bannerDraft && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div onClick={() => setIsBannerModalOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <form onSubmit={saveBanner} className="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#EEE9DF]">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#B99A63] font-bold">Homepage CMS</span>
                <h3 className="font-serif text-xl font-bold text-[#17263D]">
                  {editingBanner ? 'Edit Hero Banner' : 'Add Hero Banner'}
                </h3>
              </div>
              <button type="button" onClick={() => setIsBannerModalOpen(false)} className="p-2 text-[#736B5E] hover:text-[#17263D]"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                ['eyebrow', 'Eyebrow'], ['heading', 'Main Heading'], ['subheading', 'Subheading'],
                ['buttonText1', 'Primary Button Text'], ['buttonLink1', 'Primary Button Link'],
                ['buttonText2', 'Secondary Button Text'], ['buttonLink2', 'Secondary Button Link'],
                ['desktopImageUrl', 'Desktop Image URL'], ['mobileImageUrl', 'Mobile Image URL'],
                ['badgeText', 'Badge Text'],
              ].map(([field, label]) => (
                <label key={field} className={`space-y-1 ${field === 'subheading' ? 'md:col-span-2' : ''}`}>
                  <span className="font-semibold text-[#17263D]">{label}</span>
                  {field === 'subheading' ? (
                    <textarea value={String(bannerDraft[field as keyof HomepageBanner] ?? '')} onChange={(e) => setBannerDraft({ ...bannerDraft, [field]: e.target.value })} rows={3} className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md" />
                  ) : (
                    <input value={String(bannerDraft[field as keyof HomepageBanner] ?? '')} onChange={(e) => setBannerDraft({ ...bannerDraft, [field]: e.target.value })} className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md" />
                  )}
                </label>
              ))}
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-xl border border-[#EEE9DF] bg-[#FCFAF7]">
                <label className="space-y-1">
                  <span className="font-semibold text-[#17263D]">Desktop image position</span>
                  <select
                    value={bannerDraft.desktopPosition || '50% 50%'}
                    onChange={(e) => setBannerDraft({ ...bannerDraft, desktopPosition: e.target.value })}
                    className="w-full p-2.5 bg-white border border-[#EEE9DF] rounded-md"
                  >
                    {['50% 50%','50% 20%','50% 80%','20% 50%','80% 50%','20% 20%','80% 20%','20% 80%','80% 80%'].map((position) => (
                      <option key={position} value={position}>{position}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#17263D]">Desktop zoom: {(bannerDraft.desktopZoom || 1).toFixed(1)}x</span>
                  <input type="range" min="1" max="2" step="0.1" value={bannerDraft.desktopZoom || 1} onChange={(e) => setBannerDraft({ ...bannerDraft, desktopZoom: Number(e.target.value) })} className="w-full accent-[#B99A63]" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#17263D]">Image overlay: {bannerDraft.overlayOpacity ?? 35}%</span>
                  <input type="range" min="0" max="70" step="5" value={bannerDraft.overlayOpacity ?? 35} onChange={(e) => setBannerDraft({ ...bannerDraft, overlayOpacity: Number(e.target.value) })} className="w-full accent-[#B99A63]" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#17263D]">Mobile image position</span>
                  <select
                    value={bannerDraft.mobilePosition || '50% 50%'}
                    onChange={(e) => setBannerDraft({ ...bannerDraft, mobilePosition: e.target.value })}
                    className="w-full p-2.5 bg-white border border-[#EEE9DF] rounded-md"
                  >
                    {['50% 50%','50% 20%','50% 80%','20% 50%','80% 50%','20% 20%','80% 20%','20% 80%','80% 80%'].map((position) => (
                      <option key={position} value={position}>{position}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-semibold text-[#17263D]">Mobile zoom: {(bannerDraft.mobileZoom || 1).toFixed(1)}x</span>
                  <input type="range" min="1" max="2" step="0.1" value={bannerDraft.mobileZoom || 1} onChange={(e) => setBannerDraft({ ...bannerDraft, mobileZoom: Number(e.target.value) })} className="w-full accent-[#B99A63]" />
                </label>
              </div>

              <label className="space-y-1">
                <span className="font-semibold text-[#17263D]">Display Order</span>
                <input type="number" value={bannerDraft.sortOrder} onChange={(e) => setBannerDraft({ ...bannerDraft, sortOrder: Number(e.target.value) })} className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md" />
              </label>
              <label className="flex items-center gap-2 pt-5">
                <input type="checkbox" checked={bannerDraft.isActive} onChange={(e) => setBannerDraft({ ...bannerDraft, isActive: e.target.checked })} />
                <span className="font-semibold text-[#17263D]">Banner active</span>
              </label>
            </div>

            <div className="bg-[#F8F5EF] border border-[#EEE9DF] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#17263D]">Banner image gallery</p>
                  <p className="text-[#736B5E] mt-0.5">Click an image to use it for desktop and mobile.</p>
                </div>
                <label className="btn-gold inline-flex items-center gap-2 px-4 py-2.5 cursor-pointer font-bold uppercase tracking-wider">
                  <Plus className="w-4 h-4" />
                  <span>Add Image from Device</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadBannerImage(file, 'desktopImageUrl', true);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {[
                  ...new Set(banners.map((banner) => banner.desktopImageUrl).filter((url) => Boolean(url))),
                ]
                  .filter((url) => !deletedQuickBannerImages.includes(url))
                  .map((url, index) => {
                  const imageName = url.split('/').pop() || 'banner-image';
                  const uploaded = uploadedBannerImages.find((file) => file.url === url);
                  const galleryImage = uploaded || { name: imageName, url };
                  return (
                    <div key={url} className="relative group rounded-lg overflow-hidden border border-[#DDD5CA] bg-white">
                      <button
                        type="button"
                        onClick={() => setBannerDraft({ ...bannerDraft, desktopImageUrl: url, mobileImageUrl: url })}
                        className="block w-full text-left"
                        title="Use for desktop and mobile"
                      >
                        <img src={url} alt={`Banner image ${index + 1}`} className="w-full h-24 object-cover" />
                      </button>
                      <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            void deleteBannerImage(galleryImage);
                          }}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow hover:bg-red-700"
                          title="Delete banner image"
                          aria-label="Delete banner image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-2 p-3 rounded-xl border border-[#EEE9DF] bg-[#FCFAF7]">
                <span className="font-semibold text-[#17263D]">Desktop banner preview</span>
                {bannerDraft.desktopImageUrl ? (
                  <img src={bannerDraft.desktopImageUrl} alt="Desktop banner preview" className="w-full h-32 object-cover rounded-md border border-[#EEE9DF]" />
                ) : (
                  <div className="w-full h-32 rounded-md border border-dashed border-[#DDD5CA] flex items-center justify-center text-[#A0988A]">No image selected</div>
                )}
              </div>
              <div className="space-y-2 p-3 rounded-xl border border-[#EEE9DF] bg-[#FCFAF7]">
                <span className="font-semibold text-[#17263D]">Mobile banner preview</span>
                {bannerDraft.mobileImageUrl ? (
                  <img src={bannerDraft.mobileImageUrl} alt="Mobile banner preview" className="w-full h-32 object-cover rounded-md border border-[#EEE9DF]" />
                ) : (
                  <div className="w-full h-32 rounded-md border border-dashed border-[#DDD5CA] flex items-center justify-center text-[#A0988A]">No image selected</div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setIsBannerModalOpen(false)} className="px-5 py-2.5 rounded border border-[#DDD5CA] text-[#736B5E]">Cancel</button>
              <button type="submit" className="btn-gold px-6 py-2.5 font-bold uppercase tracking-wider">{editingBanner ? 'Save Changes' : 'Add Banner'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
