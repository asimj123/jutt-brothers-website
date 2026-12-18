import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Heart,
  Truck,
  RotateCcw,
  ShieldCheck,
  Check,
  Star,
  Share2,
  Phone,
  Sparkles,
  ArrowRight,
  Maximize2,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../../utils/api';
import type { Product, Review } from '../../types/fabric';
import { formatPkr, getProductBadge } from '../../utils/fabricEngine';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { useStorefront } from '../../contexts/StorefrontContext';
import { ProductCard } from '../../components/common/ProductCard';

interface ProductDetailPageProps {
  productIdOrSlug: string;
  onNavigate: (path: string) => void;
}

export function ProductDetailPage({ productIdOrSlug, onNavigate }: ProductDetailPageProps) {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { settings } = useStorefront();

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  // Gallery and options
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'desc' | 'specs' | 'care' | 'shipping' | 'reviews'>('desc');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [addedRecently, setAddedRecently] = useState(false);

  // Review Form
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerCity, setReviewerCity] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    const effectiveSlug =
      productIdOrSlug || window.location.pathname.replace('/product/', '').trim();
    if (!effectiveSlug) {
      setLoading(false);
      return;
    }

    const fetchProduct = async () => {
      setLoading(true);
      try {
        const data = await apiRequest<{
          product: Product;
          relatedProducts: Product[];
          reviews: Review[];
        }>(`/api/storefront/products/${effectiveSlug}`);

        if (!isCancelled) {
          setProduct(data.product);
          setRelatedProducts(data.relatedProducts || []);
          setReviews(data.reviews || []);
          setSelectedImageIndex(Math.max(0, (data.product.images || []).findIndex((img) => img.isPrimary)));
          setSelectedColorIndex(0);
        }
      } catch (err) {
        console.error('Failed to load product detail:', err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    fetchProduct();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return () => {
      isCancelled = true;
    };
  }, [productIdOrSlug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center space-y-4">
        <div className="w-10 h-10 mx-auto border-2 border-[#B99A63] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[#736B5E]">Unfolding luxury fabric details...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-[#17263D]">Fabric Not Found</h2>
        <p className="text-xs text-[#736B5E]">The selected unstitched fabric may have sold out or is no longer listed.</p>
        <button onClick={() => onNavigate('/shop')} className="btn-navy text-xs py-2.5 px-6">
          Return to Catalog
        </button>
      </div>
    );
  }

  const images = product.images || [];
  const colors = product.colors || [];
  const activeImage = images[selectedImageIndex] || images[0];
  const activeColor = colors[selectedColorIndex] || colors[0];
  const isWishlisted = isInWishlist(product.id);
  const badge = getProductBadge(product);

  const handleAddToCart = () => {
    addToCart(product, activeColor?.colorName, activeColor?.colorHex, quantity);
    setAddedRecently(true);
    setTimeout(() => setAddedRecently(false), 2000);
  };

  const handleBuyNow = () => {
    addToCart(product, activeColor?.colorName, activeColor?.colorHex, quantity);
    onNavigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName || !reviewComment) return;
    setReviewSubmitting(true);
    try {
      await apiRequest('/api/storefront/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          userName: reviewerName,
          userCity: reviewerCity || 'Lahore',
          rating: reviewRating,
          reviewText: reviewComment,
        }),
      });
      setReviewSuccess(true);
      setReviews((prev) => [
        {
          id: Date.now(),
          productId: product.id,
          productName: product.name,
          userName: reviewerName,
          userCity: reviewerCity || 'Lahore',
          userEmail: '',
          rating: reviewRating,
          reviewText: reviewComment,
          status: 'approved',
          isFeatured: false,
          imageUrl: '',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setReviewerName('');
      setReviewComment('');
    } catch {
      // ignore
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-16">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-xs text-[#736B5E] text-left">
        <button onClick={() => onNavigate('/')} className="hover:text-[#17263D]">Home</button>
        <span>/</span>
        <button onClick={() => onNavigate('/shop')} className="hover:text-[#17263D]">Catalog</button>
        <span>/</span>
        <button
          onClick={() => onNavigate('/shop')}
          className="hover:text-[#17263D]"
        >
          {product.categoryName || product.fabricType}
        </button>
        <span>/</span>
        <span className="text-[#17263D] font-semibold truncate max-w-xs">{product.name}</span>
      </div>

      {/* Main Product Showcase Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Gallery: Thumbnails + Main View (7 cols) */}
        <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
          {/* Vertical Thumbnails List */}
          {images.length > 1 && (
            <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-y-auto sm:max-h-[640px] shrink-0">
              {images.map((img, idx) => (
                <button
                  key={img.id || idx}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`relative w-16 sm:w-20 aspect-[3/4] rounded-lg overflow-hidden border transition-all ${
                    selectedImageIndex === idx
                      ? 'ring-2 ring-[#B99A63] border-transparent scale-102'
                      : 'border-[#EEE9DF] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.imageUrl} alt="" className="w-full h-full object-cover" />
                  {img.label && (
                    <span className="absolute bottom-0 inset-x-0 bg-[#17263D]/80 text-[8px] text-[#EEE9DF] py-0.5 truncate text-center">
                      {img.label}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Main Selected Image */}
          <div className="relative flex-1 aspect-[3/4] rounded-2xl overflow-hidden bg-[#F8F5EF] border border-[#EEE9DF] group">
            <img
              src={activeImage?.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />

            {badge && (
              <span
                className={`absolute top-4 left-4 text-xs uppercase font-bold tracking-wider px-3 py-1 rounded-sm shadow-md z-10 ${
                  badge.type === 'gold'
                    ? 'bg-[#B99A63] text-[#17263D]'
                    : badge.type === 'navy'
                    ? 'bg-[#17263D] text-white'
                    : 'bg-emerald-800 text-white'
                }`}
              >
                {badge.label}
              </span>
            )}

            {/* Lightbox / Zoom Trigger */}
            <button
              onClick={() => setIsLightboxOpen(true)}
              className="absolute bottom-4 right-4 p-2.5 rounded-full bg-white/80 hover:bg-[#17263D] text-[#17263D] hover:text-white backdrop-blur-md transition-colors shadow-md"
              title="View full-resolution texture zoom"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            {/* Image type label pill */}
            {activeImage?.label && (
              <span className="absolute top-4 right-4 text-[10px] uppercase tracking-wider font-semibold px-2.5 py-1 bg-white/85 text-[#17263D] backdrop-blur-md rounded-md shadow-sm">
                {activeImage.label}
              </span>
            )}
          </div>
        </div>

        {/* Product Information (5 cols) */}
        <div className="lg:col-span-5 space-y-6 text-left">
          <div>
            <div className="flex items-center justify-between text-xs text-[#736B5E] mb-2">
              <span className="font-semibold uppercase tracking-wider text-[#B99A63]">
                {product.fabricType}
              </span>
              <span>SKU: <strong>{product.sku}</strong></span>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#17263D] leading-tight">
              {product.name}
            </h1>

            {/* Rating Stars */}
            <div className="flex items-center gap-2 mt-2">
              <div className="flex items-center gap-1 text-[#B99A63]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <span className="text-xs font-semibold text-[#17263D]">{product.ratingAvg}</span>
              <span className="text-xs text-[#736B5E]">({reviews.length} customer reviews)</span>
            </div>
          </div>

          {/* Pricing */}
          <div className="flex items-baseline gap-3 p-4 bg-[#F8F5EF] rounded-xl border border-[#EEE9DF]">
            <span className="font-serif text-3xl font-bold text-[#17263D]">
              {formatPkr(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-base text-[#A0988A] line-through">
                {formatPkr(product.originalPrice)}
              </span>
            )}
            <span className="text-xs text-emerald-800 font-semibold ml-auto">
              {product.stockQuantity > 0 ? 'In Stock (Ready to Dispatch)' : 'Sold Out'}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-[#736B5E] leading-relaxed">
            {product.shortDescription || product.description}
          </p>

          {/* Color Selection */}
          {colors.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#17263D] uppercase tracking-wider flex items-center justify-between">
                <span>Fabric Color:</span>
                <span className="font-medium text-[#B99A63]">{activeColor?.colorName}</span>
              </label>
              <div className="flex items-center gap-2.5">
                {colors.map((c, i) => (
                  <button
                    key={c.id || i}
                    onClick={() => setSelectedColorIndex(i)}
                    title={c.colorName}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${
                      selectedColorIndex === i
                        ? 'ring-2 ring-[#B99A63] scale-110 border-white shadow-md'
                        : 'border-black/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.colorHex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Unstitched Suit Dimensions Pill */}
          <div className="grid grid-cols-2 gap-3 p-3 bg-white rounded-lg border border-[#EEE9DF] text-xs">
            <div>
              <span className="text-[10px] uppercase text-[#A0988A] font-medium block">Standard Yardage</span>
              <span className="font-semibold text-[#17263D]">{product.suitLength}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#A0988A] font-medium block">Fabric Width</span>
              <span className="font-semibold text-[#17263D]">{product.fabricWidth}</span>
            </div>
          </div>

          {/* Quantity and Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              {/* Quantity */}
              <div className="inline-flex items-center border border-[#EEE9DF] rounded-md bg-[#F8F5EF] p-1">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-8 h-8 rounded text-sm font-bold text-[#17263D] hover:bg-white transition-colors"
                >
                  -
                </button>
                <span className="px-3 text-xs font-bold text-[#17263D]">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-8 h-8 rounded text-sm font-bold text-[#17263D] hover:bg-white transition-colors"
                >
                  +
                </button>
              </div>

              {/* Add to Bag */}
              <button
                onClick={handleAddToCart}
                className="flex-1 btn-gold text-xs py-3.5 flex items-center justify-center gap-2 shadow-md uppercase tracking-wider font-bold"
              >
                {addedRecently ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{addedRecently ? 'Added to Bag' : 'Add to Shopping Bag'}</span>
              </button>

              {/* Wishlist */}
              <button
                onClick={() => toggleWishlist(product.id)}
                className={`p-3 border rounded-md transition-colors ${
                  isWishlisted
                    ? 'bg-[#17263D] text-[#B99A63] border-[#17263D]'
                    : 'border-[#EEE9DF] text-[#736B5E] hover:text-[#B99A63]'
                }`}
                title="Wishlist"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>

            {/* Buy Now (Direct checkout) */}
            <button
              onClick={handleBuyNow}
              className="w-full btn-navy text-xs py-3 uppercase tracking-wider font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              <span>Instant Buy with Cash on Delivery / Card</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* WhatsApp Concierge Inquiry */}
            <a
              href={`https://wa.me/${(settings?.whatsapp || '923008472911').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                `Hello JUTT BROTHERS Concierge, I would like to inquire about the ${product.name} (SKU: ${product.sku}, Color: ${activeColor?.colorName}).`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2.5 text-center text-xs text-[#17263D] hover:text-[#B99A63] border border-[#EEE9DF] rounded-md flex items-center justify-center gap-2 transition-colors font-medium bg-[#F8F5EF]/60"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>Inquire via WhatsApp Concierge</span>
            </a>
          </div>

          {/* Delivery & Trust Highlights */}
          <div className="pt-4 border-t border-[#EEE9DF] space-y-2 text-xs text-[#736B5E]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#B99A63] shrink-0" />
              <span>Complimentary shipping on orders above Rs. 5,000 (Nationwide 2-3 business days)</span>
            </div>
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#B99A63] shrink-0" />
              <span>7-Day Return and Exchange Guarantee for uncut fabrics</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B99A63] shrink-0" />
              <span>Includes premium gold-embossed presentation box and branded buttons</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Section: Description, Specs, Care, Shipping, Reviews */}
      <div className="bg-white rounded-2xl border border-[#EEE9DF] shadow-sm p-6 sm:p-10 space-y-8 text-left">
        {/* Tab Headers */}
        <div className="flex items-center gap-2 sm:gap-6 border-b border-[#EEE9DF] overflow-x-auto pb-2">
          {[
            { id: 'desc', label: 'Description & Heritage' },
            { id: 'specs', label: 'Fabric Specifications' },
            { id: 'care', label: 'Washing & Care' },
            { id: 'shipping', label: 'Shipping & Exchange' },
            { id: 'reviews', label: `Customer Reviews (${reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-3 text-xs sm:text-sm uppercase font-serif tracking-wider font-bold transition-all border-b-2 shrink-0 ${
                activeTab === tab.id
                  ? 'border-[#B99A63] text-[#17263D]'
                  : 'border-transparent text-[#736B5E] hover:text-[#17263D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content 1: Description */}
        {activeTab === 'desc' && (
          <div className="space-y-4 text-xs sm:text-sm text-[#4A4A4A] leading-relaxed max-w-4xl">
            <h3 className="font-serif text-lg font-bold text-[#17263D]">
              Elegance in Every Thread: {product.name}
            </h3>
            <p>{product.description}</p>
            <p>
              Each suit length is woven under stringent temperature-controlled humidity to preserve natural fiber elasticity and luster. Whether tailored into a classical kurta pajama, celebratory Eid shalwar kameez, or formal waistcoat ensemble, this fabric yields an impeccable drape.
            </p>
          </div>
        )}

        {/* Tab Content 2: Technical Specs */}
        {activeTab === 'specs' && (
          <div className="max-w-2xl">
            <table className="w-full text-xs text-left border-collapse">
              <tbody>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium w-1/3">Fabric Classification</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.fabricType}</td>
                </tr>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium">Standard Cut Length</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.suitLength}</td>
                </tr>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium">Fabric Width (Arz)</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.fabricWidth}</td>
                </tr>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium">Fiber Composition</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.composition || '100% Pure Natural Fibers'}</td>
                </tr>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium">Loom Weave</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.weave || 'Precision Plain Weave'}</td>
                </tr>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium">Finishing Technology</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.finishing || 'Liquid Ammonia Silky Finish'}</td>
                </tr>
                <tr className="border-b border-[#EEE9DF]">
                  <td className="py-2.5 text-[#736B5E] font-medium">Ideal Season</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.season}</td>
                </tr>
                <tr>
                  <td className="py-2.5 text-[#736B5E] font-medium">Recommended Occasion</td>
                  <td className="py-2.5 font-bold text-[#17263D]">{product.occasion}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Tab Content 3: Washing & Care */}
        {activeTab === 'care' && (
          <div className="space-y-4 text-xs sm:text-sm text-[#4A4A4A] leading-relaxed max-w-2xl">
            <h3 className="font-serif text-base font-bold text-[#17263D]">
              Preserving Your Fabric’s Royal Fall
            </h3>
            <p>{product.washingInstructions || 'Pre-shrink fabric in cold water for 1-2 hours prior to bespoke tailoring.'}</p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#736B5E]">
              <li>Do not use chemical bleach or chlorine detergents.</li>
              <li>Hand wash or gentle cold machine cycle with mild wool/silk wash.</li>
              <li>Dry in partial shade away from direct scorching sunlight to safeguard rich dye luster.</li>
              <li>Warm steam iron while slightly damp for the crispest subcontinental finish.</li>
            </ul>
          </div>
        )}

        {/* Tab Content 4: Shipping & Exchange */}
        {activeTab === 'shipping' && (
          <div className="space-y-4 text-xs sm:text-sm text-[#4A4A4A] leading-relaxed max-w-2xl">
            <h3 className="font-serif text-base font-bold text-[#17263D]">Nationwide Delivery & Returns</h3>
            <p>
              We dispatch all orders via premium courier services (TCS and Leopards Courier) within 24 hours of placement. Delivery takes 2 to 3 business days across all cities in Pakistan.
            </p>
            <p>
              <strong>7-Day Exchange Policy:</strong> If you are not completely satisfied with the texture or color shade upon arrival, you may return the uncut fabric in its original luxury presentation box within 7 days for a full exchange or store credit.
            </p>
          </div>
        )}

        {/* Tab Content 5: Reviews */}
        {activeTab === 'reviews' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Existing Reviews List */}
              <div className="space-y-4">
                <h4 className="font-serif text-base font-bold text-[#17263D]">Customer Feedback</h4>
                {reviews.length === 0 ? (
                  <p className="text-xs text-[#736B5E]">No reviews yet. Be the first gentleman to review this fabric!</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="p-4 bg-[#F8F5EF] rounded-xl border border-[#EEE9DF] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-[#B99A63]">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        <span className="text-[10px] text-[#A0988A]">{rev.createdAt?.slice(0, 10)}</span>
                      </div>
                      <p className="text-xs text-[#252525] italic leading-relaxed">"{rev.reviewText}"</p>
                      {rev.imageUrl && (
                        <a href={rev.imageUrl} target="_blank" rel="noopener noreferrer" className="inline-block mt-2">
                          <img
                            src={rev.imageUrl}
                            alt={`Photo shared by ${rev.userName}`}
                            className="w-24 h-24 rounded-lg object-cover border border-[#EEE9DF]"
                            loading="lazy"
                          />
                        </a>
                      )}
                      <div className="text-[11px] font-semibold text-[#17263D]">
                        {rev.userName} <span className="text-[#A0988A] font-normal">• {rev.userCity || 'Lahore'}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Submit Review Form */}
              <div className="p-6 bg-[#F8F5EF] rounded-xl border border-[#EEE9DF] space-y-4">
                <h4 className="font-serif text-base font-bold text-[#17263D]">Write a Review</h4>
                {reviewSuccess ? (
                  <div className="p-4 bg-emerald-100 text-emerald-800 rounded-md text-xs flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>Thank you! Your fabric review has been posted.</span>
                  </div>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Your Name</label>
                      <input
                        type="text"
                        required
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        placeholder="e.g. Asim Jutt"
                        className="w-full text-xs p-2.5 bg-white border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Your City</label>
                      <input
                        type="text"
                        value={reviewerCity}
                        onChange={(e) => setReviewerCity(e.target.value)}
                        placeholder="e.g. Lahore / Islamabad"
                        className="w-full text-xs p-2.5 bg-white border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Star Rating</label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setReviewRating(star)}
                            className={`p-1 text-lg ${reviewRating >= star ? 'text-[#B99A63]' : 'text-[#CCC]'}`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Review Comments</label>
                      <textarea
                        required
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Describe the fabric touch, fall, and tailoring experience..."
                        className="w-full text-xs p-2.5 bg-white border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="btn-navy text-xs py-2.5 px-6 uppercase tracking-wider font-bold"
                    >
                      {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Related Fabrics Carousel */}
      {relatedProducts.length > 0 && (
        <div className="space-y-6 text-left">
          <div className="flex items-center justify-between pb-3 border-b border-[#EEE9DF]">
            <div>
              <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63] block">
                Complementary Weaves
              </span>
              <h3 className="font-serif text-2xl font-bold text-[#17263D]">
                You May Also Admire
              </h3>
            </div>
            <button
              onClick={() => onNavigate('/shop')}
              className="text-xs uppercase tracking-wider text-[#B99A63] hover:underline font-semibold"
            >
              View More &rarr;
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      )}

      {/* Fullscreen Texture Lightbox Modal */}
      {isLightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <button
            onClick={() => setIsLightboxOpen(false)}
            className="absolute top-6 right-6 p-2 text-white/80 hover:text-white rounded-full bg-white/10"
            aria-label="Close lightbox"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-4xl max-h-[85vh] overflow-hidden rounded-xl">
            <img
              src={activeImage?.imageUrl}
              alt={product.name}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
