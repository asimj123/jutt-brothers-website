import React, { useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Star,
  Check,
  AlertCircle,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';
import type { Category, Collection, Product, ProductColor, ProductImage } from '../../types/fabric';
import { apiRequest } from '../../utils/api';

interface ProductModalProps {
  product: Product | null; // null when adding a new product
  categories: Category[];
  collections: Collection[];
  onClose: () => void;
  onSaved: () => void;
}

export function ProductModal({
  product,
  categories,
  collections,
  onClose,
  onSaved,
}: ProductModalProps) {
  const isEditing = Boolean(product);

  // Basic Information
  const [name, setName] = useState(product?.name || '');
  const [slug, setSlug] = useState(product?.slug || '');
  const [sku, setSku] = useState(product?.sku || `JB-${Math.floor(1000 + Math.random() * 9000)}`);
  const [categoryId, setCategoryId] = useState<number>(
    product?.categoryId || categories[0]?.id || 1
  );
  const [collectionId, setCollectionId] = useState<number | null>(
    product?.collectionId || null
  );
  const [fabricType, setFabricType] = useState(product?.fabricType || 'Premium Cotton');
  const [season, setSeason] = useState(product?.season || 'All Season');
  const [occasion, setOccasion] = useState(product?.occasion || 'Everyday Luxury');
  const [price, setPrice] = useState(product?.price || 4500);
  const [originalPrice, setOriginalPrice] = useState<number | ''>(product?.originalPrice || '');
  const [discountPercent, setDiscountPercent] = useState<number | ''>(product?.discountPercent || '');
  const [stockQuantity, setStockQuantity] = useState(product?.stockQuantity || 40);

  // Technical Specs
  const [suitLength, setSuitLength] = useState(product?.suitLength || '4.5 Meters Unstitched');
  const [fabricWidth, setFabricWidth] = useState(product?.fabricWidth || '54-56 Inches (Bara Arz)');
  const [composition, setComposition] = useState(product?.composition || '100% Pure Natural Fibers');
  const [weave, setWeave] = useState(product?.weave || 'High Density Plain Weave');
  const [finishing, setFinishing] = useState(product?.finishing || 'Liquid Ammonia Soft Mercerized');
  const [washingInstructions, setWashingInstructions] = useState(
    product?.washingInstructions || 'Cold hand wash or gentle cycle. Do not bleach. Steam iron.'
  );

  // Descriptions
  const [shortDescription, setShortDescription] = useState(product?.shortDescription || '');
  const [description, setDescription] = useState(product?.description || '');

  // Badges & Toggles
  const [isNewArrival, setIsNewArrival] = useState(product?.isNewArrival ?? true);
  const [isBestseller, setIsBestseller] = useState(product?.isBestseller ?? false);
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false);
  const [isActive, setIsActive] = useState(product?.isActive ?? true);

  // Colors
  const [colors, setColors] = useState<ProductColor[]>(
    product?.colors?.length
      ? product.colors
      : [{ id: 1, productId: 0, colorName: 'Natural Ivory', colorHex: '#F8F5EF', inStock: true }]
  );

  // Images List (Supports 4-8+ images, PLUS (+) button)
  const [images, setImages] = useState<ProductImage[]>(
    product?.images?.length
      ? product.images
      : [
          {
            id: 1,
            productId: 0,
            imageUrl: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=1000&auto=format&fit=crop&q=80',
            label: 'Fabric View',
            isPrimary: true,
            sortOrder: 0,
          },
        ]
  );

  // State for adding a new image via the PLUS (+) Button
  const [showAddImageField, setShowAddImageField] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageLabel, setNewImageLabel] = useState('Fabric View');

  // Submit states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Preset curated fabric images for easy one-click testing
  const presetImages = [
    { label: 'Texture Macro View', url: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=1000&auto=format&fit=crop&q=80' },
    { label: 'Styled Model Look', url: 'https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?w=1000&auto=format&fit=crop&q=80' },
    { label: 'Weave Detail', url: 'https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?w=1000&auto=format&fit=crop&q=80' },
    { label: 'Presentation Fold', url: 'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?w=1000&auto=format&fit=crop&q=80' },
    { label: 'Shalwar Kameez Drape', url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=1000&auto=format&fit=crop&q=80' },
  ];

  const handleAddNewImage = () => {
    if (!newImageUrl.trim()) return;
    const newImg: ProductImage = {
      id: Date.now(),
      productId: product?.id || 0,
      imageUrl: newImageUrl.trim(),
      label: newImageLabel,
      isPrimary: images.length === 0,
      sortOrder: images.length,
    };
    setImages([...images, newImg]);
    setNewImageUrl('');
    setShowAddImageField(false);
  };

  const handleUploadImage = async (file: File) => {
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      setError('Choose a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image exceeds the 10 MB limit.');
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
      setImages((current) => [
        ...current,
        {
          id: Date.now(),
          productId: product?.id || 0,
          imageUrl: response.imageUrl,
          label: newImageLabel,
          isPrimary: current.length === 0,
          sortOrder: current.length,
        },
      ]);
      setShowAddImageField(false);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Could not upload image.');
    }
  };

  const handleSetPrimary = (index: number) => {
    setImages(
      images.map((img, i) => ({
        ...img,
        isPrimary: i === index,
      }))
    );
  };

  const handleRemoveImage = (index: number) => {
    const next = images.filter((_, i) => i !== index);
    if (next.length > 0 && !next.some((img) => img.isPrimary)) {
      next[0].isPrimary = true;
    }
    setImages(next);
  };

  const handleAddColor = () => {
    const newColor: ProductColor = {
      id: Date.now(),
      productId: product?.id || 0,
      colorName: 'Royal Navy',
      colorHex: '#17263D',
      inStock: true,
    };
    setColors([...colors, newColor]);
  };

  const handleRemoveColor = (index: number) => {
    setColors(colors.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name is required');
      return;
    }
    if (images.length === 0) {
      setError('Please add at least one fabric photo');
      return;
    }

    setLoading(true);
    setError('');

    const payload = {
      name: name.trim(),
      slug: slug.trim() || undefined,
      sku: sku.trim(),
      categoryId: Number(categoryId),
      collectionId: collectionId ? Number(collectionId) : null,
      fabricType: fabricType.trim(),
      season,
      occasion,
      price: Number(price),
      originalPrice: originalPrice ? Number(originalPrice) : null,
      discountPercent: discountPercent ? Number(discountPercent) : null,
      stockQuantity: Number(stockQuantity),
      suitLength,
      fabricWidth,
      composition,
      weave,
      finishing,
      washingInstructions,
      shortDescription,
      description,
      isNewArrival,
      isBestseller,
      isFeatured,
      isActive,
      colors: colors.map((c) => ({
        colorName: c.colorName,
        colorHex: c.colorHex,
        inStock: c.inStock !== false,
      })),
      images: images.map((img, idx) => ({
        imageUrl: img.imageUrl,
        label: img.label || 'Fabric View',
        isPrimary: img.isPrimary,
        sortOrder: idx,
      })),
    };

    try {
      if (isEditing && product) {
        await apiRequest(`/api/admin/products/${product.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err: any) {
      setError(err.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      <div onClick={onClose} className="fixed inset-0 bg-black/60 backdrop-blur-sm" />

      <div className="relative bg-white rounded-2xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl z-10 my-8 max-h-[90vh] overflow-y-auto text-left space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#EEE9DF]">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#17263D]">
              {isEditing ? `Edit: ${product?.name}` : 'Add New Unstitched Fabric'}
            </h2>
            <span className="text-xs text-[#736B5E]">
              Fill in all product specifications, color swatches, and upload photos.
            </span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-[#736B5E] hover:text-[#17263D]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 text-xs">
          {/* Section 1: Basic Information */}
          <div className="space-y-3">
            <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-1 border-b border-[#EEE9DF]">
              1. Basic Product Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="font-semibold text-[#17263D] block mb-1">Fabric Title</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Royal Giza Liquid Ammonia Cotton"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">SKU / Code</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Curated Collection</label>
                <select
                  value={collectionId || ''}
                  onChange={(e) => setCollectionId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                >
                  <option value="">None / Standard Catalog</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Fabric Type</label>
                <input
                  type="text"
                  required
                  value={fabricType}
                  onChange={(e) => setFabricType(e.target.value)}
                  placeholder="e.g. Pure Boski, Egyptian Cotton"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Pricing and Inventory */}
          <div className="space-y-3">
            <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-1 border-b border-[#EEE9DF]">
              2. Pricing & Stock
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Selling Price (Rs.)</label>
                <input
                  type="number"
                  required
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold text-[#17263D]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Original Price (Rs.)</label>
                <input
                  type="number"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value ? Number(e.target.value) : '')}
                  placeholder="Optional strike price"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Discount %</label>
                <input
                  type="number"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value ? Number(e.target.value) : '')}
                  placeholder="e.g. 15"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Stock Quantity (Suits)</label>
                <input
                  type="number"
                  required
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(Number(e.target.value))}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded font-bold text-[#17263D]"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Technical Specifications */}
          <div className="space-y-3">
            <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-1 border-b border-[#EEE9DF]">
              3. Fabric Specifications
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Suit Length</label>
                <input
                  type="text"
                  value={suitLength}
                  onChange={(e) => setSuitLength(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Fabric Width (Arz)</label>
                <input
                  type="text"
                  value={fabricWidth}
                  onChange={(e) => setFabricWidth(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Season</label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                >
                  <option value="All Season">All Season</option>
                  <option value="Summer">Summer</option>
                  <option value="Winter">Winter</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Occasion</label>
                <input
                  type="text"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Composition</label>
                <input
                  type="text"
                  value={composition}
                  onChange={(e) => setComposition(e.target.value)}
                  placeholder="e.g. 100% Pure Mulberry Silk"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Weave</label>
                <input
                  type="text"
                  value={weave}
                  onChange={(e) => setWeave(e.target.value)}
                  placeholder="e.g. Plain Weave, Satin Weave"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Finishing</label>
                <input
                  type="text"
                  value={finishing}
                  onChange={(e) => setFinishing(e.target.value)}
                  placeholder="e.g. Liquid Ammonia Mercerized"
                  className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                />
              </div>
            </div>
          </div>

          {/* Section 4: PRODUCT IMAGE MANAGER WITH PLUS (+) BUTTON */}
          <div className="space-y-3 bg-[#F8F5EF]/80 p-4 rounded-xl border border-[#EEE9DF]">
            <div className="flex items-center justify-between pb-2 border-b border-[#EEE9DF]">
              <div>
                <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#B99A63]" />
                  <span>4. Product Images Gallery ({images.length} images)</span>
                </h3>
                <span className="text-[11px] text-[#736B5E]">
                  Supports 4–5+ images. Use the clear PLUS (+) button to add unlimited angles.
                </span>
              </div>

              {/* Prominent PLUS (+) Button */}
              <button
                type="button"
                onClick={() => setShowAddImageField(true)}
                className="btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm font-bold uppercase tracking-wider"
              >
                <Plus className="w-4 h-4" />
                <span>Add Image (+)</span>
              </button>
            </div>

            {/* Field to Add New Image */}
            {showAddImageField && (
              <div className="p-3 bg-white rounded-lg border border-[#B99A63]/50 space-y-2 shadow-sm animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#17263D] text-xs">Add New Image URL</span>
                  <button
                    type="button"
                    onClick={() => setShowAddImageField(false)}
                    className="text-[#736B5E] hover:text-[#17263D]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <label className="block p-3 rounded-lg border border-dashed border-[#B99A63]/60 bg-[#FCFAF7] cursor-pointer">
                  <span className="font-bold text-[#17263D]">Upload Photos from Device</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="mt-2 block w-full text-xs file:mr-3 file:border-0 file:rounded file:bg-[#17263D] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadImage(file);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <input
                      type="url"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="Paste high-res image URL (Unsplash or direct image link)..."
                      className="w-full p-2 text-xs bg-[#F8F5EF] border border-[#EEE9DF] rounded focus:outline-none focus:border-[#B99A63]"
                    />
                  </div>
                  <div>
                    <select
                      value={newImageLabel}
                      onChange={(e) => setNewImageLabel(e.target.value)}
                      className="w-full p-2 text-xs bg-[#F8F5EF] border border-[#EEE9DF] rounded"
                    >
                      <option value="Fabric View">Fabric View</option>
                      <option value="Texture View">Texture View</option>
                      <option value="Styled Look">Styled Look</option>
                      <option value="Model Gallery">Model Gallery</option>
                      <option value="Details">Details</option>
                    </select>
                  </div>
                </div>

                {/* Preset image suggestions */}
                <div className="pt-2">
                  <span className="text-[10px] text-[#A0988A] block mb-1">
                    Or select a luxury fabric preset:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {presetImages.map((p, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => {
                          setNewImageUrl(p.url);
                          setNewImageLabel(p.label);
                        }}
                        className="px-2 py-0.5 bg-[#F8F5EF] hover:bg-[#17263D] hover:text-white rounded text-[10px] text-[#4A4A4A] border border-[#EEE9DF]"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddImageField(false)}
                    className="px-3 py-1 text-xs text-[#736B5E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddNewImage}
                    disabled={!newImageUrl.trim()}
                    className="btn-navy text-xs py-1 px-4 disabled:opacity-50"
                  >
                    Add Image to Gallery
                  </button>
                </div>
              </div>
            )}

            {/* Current Images Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {images.map((img, idx) => (
                <div
                  key={img.id || idx}
                  className={`relative aspect-[3/4] rounded-lg overflow-hidden border bg-white shadow-sm group ${
                    img.isPrimary ? 'ring-2 ring-[#B99A63] border-transparent' : 'border-[#EEE9DF]'
                  }`}
                >
                  <img src={img.imageUrl} alt="" className="w-full h-full object-cover" />
                  <div className="absolute top-1 right-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="p-1 rounded bg-black/60 text-white hover:bg-red-700 transition-colors"
                      title="Remove image"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 text-center">
                    <span className="text-[9px] text-white block truncate">{img.label}</span>
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(idx)}
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded mt-1 ${
                        img.isPrimary ? 'bg-[#B99A63] text-[#17263D]' : 'bg-white/20 text-white hover:bg-white/40'
                      }`}
                    >
                      {img.isPrimary ? 'Primary Image' : 'Set as Primary'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Available Colors */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-[#EEE9DF]">
              <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider">
                5. Available Fabric Colors
              </h3>
              <button
                type="button"
                onClick={handleAddColor}
                className="text-xs text-[#B99A63] hover:underline font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Color Swatch</span>
              </button>
            </div>

            <div className="space-y-2">
              {colors.map((c, idx) => (
                <div key={c.id || idx} className="flex items-center gap-3 bg-[#F8F5EF] p-2 rounded border border-[#EEE9DF]">
                  <input
                    type="color"
                    value={c.colorHex}
                    onChange={(e) => {
                      const next = [...colors];
                      next[idx].colorHex = e.target.value;
                      setColors(next);
                    }}
                    className="w-8 h-8 rounded border border-black/20 cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={c.colorName}
                    onChange={(e) => {
                      const next = [...colors];
                      next[idx].colorName = e.target.value;
                      setColors(next);
                    }}
                    placeholder="Color Name (e.g. Royal Navy, Pure White)"
                    className="flex-1 p-1.5 bg-white border border-[#EEE9DF] rounded text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveColor(idx)}
                    className="p-1 text-[#A0988A] hover:text-red-700"
                    title="Remove color"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Section 6: Descriptions & Visibility Flags */}
          <div className="space-y-3">
            <h3 className="font-serif text-sm font-bold text-[#17263D] uppercase tracking-wider pb-1 border-b border-[#EEE9DF]">
              6. Descriptions & Display Badges
            </h3>

            <div>
              <label className="font-semibold text-[#17263D] block mb-1">Short Description (Cards & Previews)</label>
              <input
                type="text"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="1-2 sentences highlighting weave and feel..."
                className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
              />
            </div>

            <div>
              <label className="font-semibold text-[#17263D] block mb-1">Detailed Description (Full Product Page)</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Full fabric heritage, yarn count, drape, and styling suggestions..."
                className="w-full p-2 bg-[#F8F5EF] border border-[#EEE9DF] rounded"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer font-medium text-[#17263D]">
                <input
                  type="checkbox"
                  checked={isNewArrival}
                  onChange={(e) => setIsNewArrival(e.target.checked)}
                  className="accent-[#B99A63]"
                />
                <span>New Arrival Badge</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-medium text-[#17263D]">
                <input
                  type="checkbox"
                  checked={isBestseller}
                  onChange={(e) => setIsBestseller(e.target.checked)}
                  className="accent-[#B99A63]"
                />
                <span>Bestseller Badge</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-medium text-[#17263D]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-[#B99A63]"
                />
                <span>Royal Collection (Featured)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-medium text-[#17263D]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#B99A63]"
                />
                <span>Publish on Storefront (Active)</span>
              </label>
            </div>
          </div>

          {/* Submit / Cancel Buttons */}
          <div className="pt-4 border-t border-[#EEE9DF] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#736B5E] hover:text-[#17263D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-gold text-xs py-2.5 px-6 font-bold uppercase tracking-wider shadow-sm"
            >
              {loading ? 'Saving Fabric...' : isEditing ? 'Save Changes' : 'Publish Fabric'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
