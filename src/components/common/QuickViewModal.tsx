import React, { useEffect, useState } from 'react';
import { X, ShoppingBag, Heart, Check, ArrowRight, ShieldCheck } from 'lucide-react';
import { useStorefront } from '../../contexts/StorefrontContext';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { formatPkr } from '../../utils/fabricEngine';

interface QuickViewModalProps {
  onNavigate: (path: string) => void;
}

export function QuickViewModal({ onNavigate }: QuickViewModalProps) {
  const { quickViewProduct, setQuickViewProduct } = useStorefront();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const [selectedImageIndex, setSelectedImageIndex] = useState(() =>
    Math.max(0, (quickViewProduct?.images || []).findIndex((img) => img.isPrimary))
  );
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setSelectedImageIndex(Math.max(0, (quickViewProduct?.images || []).findIndex((img) => img.isPrimary)));
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const product = quickViewProduct;
  const images = product.images || [];
  const colors = product.colors || [];
  const activeImage = images[selectedImageIndex] || images[0];
  const activeColor = colors[selectedColorIndex] || colors[0];
  const isWishlisted = isInWishlist(product.id);

  const handleAddToCart = () => {
    addToCart(product, activeColor?.colorName, activeColor?.colorHex, quantity);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      setQuickViewProduct(null);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={() => setQuickViewProduct(null)}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Modal Dialog */}
      <div className="relative bg-white rounded-2xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl overflow-hidden z-10 animate-scaleUp">
        <button
          onClick={() => setQuickViewProduct(null)}
          className="absolute top-4 right-4 p-2 text-[#736B5E] hover:text-[#17263D] rounded-full hover:bg-[#F8F5EF] transition-colors"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Gallery left */}
          <div className="space-y-3">
            <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F8F5EF] border border-[#EEE9DF]">
              <img
                src={activeImage?.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.slice(0, 5).map((img, idx) => (
                  <button
                    key={img.id || idx}
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`w-14 h-16 rounded-md overflow-hidden border shrink-0 transition-all ${
                      selectedImageIndex === idx
                        ? 'ring-2 ring-[#B99A63] border-transparent'
                        : 'border-[#EEE9DF] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img.imageUrl} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info right */}
          <div className="space-y-4 text-left">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#736B5E] mb-1">
                <span className="font-semibold uppercase tracking-wider text-[#B99A63]">
                  {product.fabricType}
                </span>
                <span>•</span>
                <span>SKU: {product.sku}</span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#17263D]">{product.name}</h2>
            </div>

            {/* Price */}
            <div className="flex items-baseline gap-3">
              <span className="font-serif text-2xl font-bold text-[#17263D]">
                {formatPkr(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-sm text-[#A0988A] line-through">
                  {formatPkr(product.originalPrice)}
                </span>
              )}
            </div>

            <p className="text-xs text-[#736B5E] leading-relaxed line-clamp-3">
              {product.shortDescription || product.description}
            </p>

            {/* Specs Summary */}
            <div className="grid grid-cols-2 gap-2 text-xs p-3 bg-[#F8F5EF] rounded-lg border border-[#EEE9DF]">
              <div>
                <span className="text-[#A0988A] block text-[10px]">Suit Length</span>
                <span className="font-medium text-[#17263D]">{product.suitLength}</span>
              </div>
              <div>
                <span className="text-[#A0988A] block text-[10px]">Fabric Width</span>
                <span className="font-medium text-[#17263D]">{product.fabricWidth}</span>
              </div>
              <div>
                <span className="text-[#A0988A] block text-[10px]">Season</span>
                <span className="font-medium text-[#17263D]">{product.season}</span>
              </div>
              <div>
                <span className="text-[#A0988A] block text-[10px]">Occasion</span>
                <span className="font-medium text-[#17263D]">{product.occasion}</span>
              </div>
            </div>

            {/* Color selection */}
            {colors.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-[#17263D] block mb-1.5">
                  Color: <span className="font-normal text-[#736B5E]">{activeColor?.colorName}</span>
                </label>
                <div className="flex items-center gap-2">
                  {colors.map((c, i) => (
                    <button
                      key={c.id || i}
                      onClick={() => setSelectedColorIndex(i)}
                      title={c.colorName}
                      className={`w-6 h-6 rounded-full border transition-all ${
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

            {/* Quantity and Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-[#EEE9DF] rounded-md bg-[#F8F5EF]">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-2.5 py-2 text-sm font-bold text-[#17263D] hover:bg-white"
                  >
                    -
                  </button>
                  <span className="px-3 text-xs font-bold text-[#17263D]">{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="px-2.5 py-2 text-sm font-bold text-[#17263D] hover:bg-white"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={handleAddToCart}
                  className="flex-1 btn-gold text-xs py-2.5 flex items-center justify-center gap-2 shadow-sm font-bold uppercase tracking-wider"
                >
                  {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                  <span>{added ? 'Added to Bag' : 'Add to Bag'}</span>
                </button>

                <button
                  onClick={() => toggleWishlist(product.id)}
                  className={`p-2.5 border rounded-md transition-colors ${
                    isWishlisted
                      ? 'bg-[#17263D] text-[#B99A63] border-[#17263D]'
                      : 'border-[#EEE9DF] text-[#736B5E] hover:text-[#B99A63]'
                  }`}
                  aria-label="Wishlist"
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              <button
                onClick={() => {
                  setQuickViewProduct(null);
                  onNavigate(`/product/${product.slug || product.id}`);
                }}
                className="w-full text-center text-xs text-[#B99A63] hover:text-[#17263D] hover:underline flex items-center justify-center gap-1 font-medium"
              >
                <span>View Full Fabric Specifications & Gallery</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
