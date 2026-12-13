import React, { useState } from 'react';
import { Heart, Eye, ShoppingBag, Check } from 'lucide-react';
import type { Product } from '../../types/fabric';
import { formatPkr, getProductBadge } from '../../utils/fabricEngine';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { useStorefront } from '../../contexts/StorefrontContext';

interface ProductCardProps {
  product: Product;
  onNavigate: (path: string) => void;
  layout?: 'grid' | 'list' | 'reference';
}

export function ProductCard({ product, onNavigate, layout = 'reference' }: ProductCardProps) {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { setQuickViewProduct } = useStorefront();

  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isAddedRecently, setIsAddedRecently] = useState(false);

  const colors = product.colors || [];
  const activeColor = colors[selectedColorIndex] || colors[0];

  const primaryImage = product.images?.find((img) => img.isPrimary) || product.images?.[0];
  const secondaryImage = product.images?.[1] || primaryImage;

  const currentDisplayImage =
    isHovered && secondaryImage ? secondaryImage.imageUrl : primaryImage?.imageUrl;

  const badge = getProductBadge(product);
  const isWishlisted = isInWishlist(product.id);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, activeColor?.colorName, activeColor?.colorHex, 1);
    setIsAddedRecently(true);
    setTimeout(() => setIsAddedRecently(false), 1600);
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuickViewProduct(product);
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  // 1. Reference 2-column horizontal split card (Signature JUTT BROTHERS layout)
  if (layout === 'reference') {
    return (
      <div
        onClick={() => onNavigate(`/product/${product.slug || product.id}`)}
        className="group bg-white border border-[#EEE9DF] hover:border-[#17263D]/40 transition-all duration-300 hover:shadow-lg cursor-pointer flex flex-col sm:flex-row overflow-hidden"
      >
        {/* Left Half: Product Image */}
        <div className="relative w-full sm:w-1/2 aspect-square sm:aspect-auto overflow-hidden bg-[#F8F5EF] shrink-0 min-h-[220px]">
          <img
            src={currentDisplayImage}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            loading="lazy"
          />

          {badge && (
            <span
              className={`absolute top-3 left-3 text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm shadow-sm ${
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
        </div>

        {/* Right Half: Warm Ivory Container with Details */}
        <div className="w-full sm:w-1/2 bg-[#F8F5EF] p-5 sm:p-6 flex flex-col justify-between text-left">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-base sm:text-lg font-bold text-[#17263D] leading-snug group-hover:text-[#B99A63] transition-colors">
                  {product.name}
                </h3>
                <p className="text-xs text-[#736B5E] mt-1 font-sans">
                  {activeColor?.colorName || product.fabricType}
                </p>
              </div>

              {/* Wishlist Heart Icon */}
              <button
                onClick={handleWishlistClick}
                className="p-1 text-[#17263D] hover:opacity-70 transition-opacity shrink-0"
                aria-label="Wishlist"
              >
                <Heart className={`w-4 h-4 sm:w-5 sm:h-5 stroke-[1.5] ${isWishlisted ? 'fill-[#17263D]' : ''}`} />
              </button>
            </div>

            {/* Price */}
            <div className="mt-4 sm:mt-6">
              <span className="font-bold text-base sm:text-lg text-[#17263D] font-sans">
                {formatPkr(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-[#A0988A] line-through ml-2 font-sans">
                  {formatPkr(product.originalPrice)}
                </span>
              )}
            </div>
          </div>

          {/* Add to Cart Button */}
          <div className="mt-5 sm:mt-6">
            <button
              onClick={handleQuickAdd}
              className="w-full bg-[#17263D] hover:bg-[#223755] text-white text-xs sm:text-sm py-2.5 px-4 font-medium flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              {isAddedRecently ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Added to Cart</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (layout === 'list') {
    return (
      <div
        onClick={() => onNavigate(`/product/${product.slug || product.id}`)}
        className="group bg-white rounded-xl border border-[#EEE9DF] hover:border-[#B99A63]/50 p-4 transition-all duration-300 hover:shadow-lg cursor-pointer flex flex-col sm:flex-row gap-6 items-center"
      >
        {/* Product image */}
        <div className="relative w-full sm:w-56 h-64 shrink-0 rounded-lg overflow-hidden bg-[#F8F5EF]">
          <img
            src={currentDisplayImage}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
          />

          {badge && (
            <span
              className={`absolute top-3 left-3 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-sm shadow-sm ${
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

          <button
            onClick={handleWishlistClick}
            className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-colors ${
              isWishlisted
                ? 'bg-[#17263D] text-[#B99A63]'
                : 'bg-white/80 text-[#252525] hover:text-[#B99A63]'
            }`}
            aria-label="Wishlist"
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Product Details */}
        <div className="flex-1 space-y-2 text-left">
          <div className="flex items-center gap-2 text-[11px] text-[#736B5E]">
            <span className="font-semibold uppercase tracking-wider text-[#B99A63]">{product.fabricType}</span>
            <span>•</span>
            <span>SKU: {product.sku}</span>
            <span>•</span>
            <span>{product.suitLength}</span>
          </div>

          <h3 className="font-serif text-lg font-bold text-[#17263D] group-hover:text-[#B99A63] transition-colors">
            {product.name}
          </h3>

          <p className="text-xs text-[#736B5E] line-clamp-2 max-w-xl">
            {product.shortDescription || product.description}
          </p>

          {/* Color swatches */}
          {colors.length > 0 && (
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[11px] text-[#736B5E]">Colors:</span>
              <div className="flex items-center gap-1.5">
                {colors.map((c, i) => (
                  <button
                    key={c.id || i}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedColorIndex(i);
                    }}
                    title={c.colorName}
                    className={`w-4 h-4 rounded-full border transition-all ${
                      selectedColorIndex === i
                        ? 'ring-2 ring-[#B99A63] scale-110 border-white'
                        : 'border-black/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.colorHex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Price and actions */}
          <div className="flex items-center justify-between pt-3 border-t border-[#EEE9DF]">
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-xl font-bold text-[#17263D]">
                {formatPkr(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-[#A0988A] line-through">
                  {formatPkr(product.originalPrice)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleQuickView}
                className="p-2 border border-[#EEE9DF] rounded-md text-[#17263D] hover:bg-[#F8F5EF]"
                title="Quick View"
              >
                <Eye className="w-4 h-4" />
              </button>

              <button
                onClick={handleQuickAdd}
                className="btn-navy text-xs py-2 px-4 flex items-center gap-1.5"
              >
                {isAddedRecently ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{isAddedRecently ? 'Added' : 'Add to Bag'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Calculate discount percentage if product has originalPrice
  const discountPercent =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : null;

  // Standard 4-col Elyscents Luxury Grid Layout
  return (
    <div
      onClick={() => onNavigate(`/product/${product.slug || product.id}`)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group bg-white rounded-xl border border-[#EEE9DF] hover:border-[#B99A63]/60 transition-all duration-300 hover:shadow-xl cursor-pointer flex flex-col justify-between overflow-hidden"
    >
      {/* 1. Image container (Elyscents 4:5 aspect ratio) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F8F5EF]">
        <img
          src={currentDisplayImage}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
          loading="lazy"
        />

        {/* Top Badges: Discount % or Custom Badge */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
          {discountPercent && discountPercent > 0 && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm bg-[#17263D] text-[#B99A63] border border-[#B99A63]/40 shadow-sm">
              Save {discountPercent}%
            </span>
          )}
          {badge && (
            <span
              className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm shadow-sm ${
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
        </div>

        {/* Wishlist Button */}
        <button
          onClick={handleWishlistClick}
          className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-md transition-all z-10 ${
            isWishlisted
              ? 'bg-[#17263D] text-[#B99A63]'
              : 'bg-white/80 text-[#252525] hover:text-[#B99A63] hover:bg-white'
          }`}
          aria-label="Toggle Wishlist"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Quick View and Quick Add Floating Overlay on desktop hover */}
        <div className="absolute inset-x-3 bottom-3 hidden sm:flex items-center gap-2 translate-y-6 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 z-10">
          <button
            onClick={handleQuickView}
            className="flex-1 bg-white/95 text-[#17263D] hover:bg-[#17263D] hover:text-white text-xs font-semibold py-2 px-3 rounded-md backdrop-blur-sm transition-colors shadow-md flex items-center justify-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Quick View</span>
          </button>
          <button
            onClick={handleQuickAdd}
            className="bg-[#B99A63] hover:bg-[#a68853] text-[#17263D] p-2 rounded-md shadow-md transition-colors"
            title="Quick Add to Bag"
          >
            {isAddedRecently ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 2. Product Meta & Details */}
      <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 text-left">
        <div>
          <div className="flex items-center justify-between text-[11px] text-[#736B5E] mb-1">
            <span className="font-semibold uppercase tracking-wider text-[#B99A63]">
              {product.fabricType}
            </span>
            <div className="flex items-center gap-1 text-[#B99A63] text-[11px]">
              <span>★</span>
              <span className="font-semibold text-[#17263D]">{product.ratingAvg || 4.9}</span>
            </div>
          </div>

          <h3 className="font-serif text-sm sm:text-base font-bold text-[#17263D] group-hover:text-[#B99A63] transition-colors line-clamp-1">
            {product.name}
          </h3>

          <div className="text-[11px] text-[#736B5E] mt-0.5">
            {product.suitLength} • {product.fabricWidth}
          </div>
        </div>

        {/* Color swatches & Pricing */}
        <div className="mt-3 pt-3 border-t border-[#EEE9DF]">
          {colors.length > 0 && (
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                {colors.slice(0, 5).map((c, i) => (
                  <button
                    key={c.id || i}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedColorIndex(i);
                    }}
                    title={c.colorName}
                    className={`w-3.5 h-3.5 rounded-full border transition-all ${
                      selectedColorIndex === i
                        ? 'ring-2 ring-[#B99A63] scale-110 border-white'
                        : 'border-black/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.colorHex }}
                  />
                ))}
                {colors.length > 5 && (
                  <span className="text-[9px] text-[#736B5E]">+{colors.length - 5}</span>
                )}
              </div>
              <span className="text-[10px] text-[#736B5E] truncate max-w-[90px]">
                {activeColor?.colorName}
              </span>
            </div>
          )}

          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-base sm:text-lg font-bold text-[#17263D]">
                {formatPkr(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-[#A0988A] line-through">
                  {formatPkr(product.originalPrice)}
                </span>
              )}
            </div>

            {/* Mobile-only Quick Add button */}
            <button
              onClick={handleQuickAdd}
              className="sm:hidden p-1.5 text-[#17263D] bg-[#F8F5EF] rounded-md hover:bg-[#B99A63] hover:text-[#17263D] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
