import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Edit, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Star, Home, ImageOff } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import type { Product } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';
import { btn, inputCls, Field, Modal, PageHeader, Spinner, StarInput, Toggle, useAdminUi } from './adminUi';
import { ImageManager, newImageKey, type ManagedImage } from './ImageManager';

const HOMEPAGE_LIMIT = 10;
const FABRIC_SUGGESTIONS = ['Boski', 'Premium Cotton', 'Wash & Wear', 'Khaddar', 'Karandi', 'Latha', 'Blended Fabric', 'Premium Suiting'];

export function ProductsPanel({ onChanged }: { onChanged?: () => void }) {
  const { notify, confirm } = useAdminUi();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);

  const load = async () => {
    try {
      const data = await apiRequest<{ products: Product[] }>('/api/admin/products');
      setProducts(data.products || []);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Could not load products.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  // The first 10 visible products (in this order) are shown on the homepage.
  const homepageIds = useMemo(
    () => new Set(products.filter((p) => p.isActive).slice(0, HOMEPAGE_LIMIT).map((p) => p.id)),
    [products]
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => [p.name, p.sku, p.fabricType].join(' ').toLowerCase().includes(q));
  }, [products, search]);

  const saveOrder = async (next: Product[]) => {
    const prev = products;
    setProducts(next);
    try {
      await apiRequest('/api/admin/products/reorder', { method: 'POST', body: JSON.stringify({ ids: next.map((p) => p.id) }) });
      onChanged?.();
    } catch (err: any) {
      setProducts(prev);
      notify(err.message || 'Could not save the new order.', 'error');
    }
  };

  const move = (id: number, delta: number) => {
    const idx = products.findIndex((p) => p.id === id);
    const to = idx + delta;
    if (idx < 0 || to < 0 || to >= products.length) return;
    const next = [...products];
    const [item] = next.splice(idx, 1);
    next.splice(to, 0, item);
    saveOrder(next);
  };

  const remove = async (p: Product) => {
    const ok = await confirm({
      title: 'Delete this product?',
      message: (
        <>
          <strong>{p.name}</strong> and all its images will be permanently removed from the website. Past orders keep their record.
        </>
      ),
      confirmLabel: 'Delete product',
      danger: true,
    });
    if (!ok) return;
    try {
      await apiRequest(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
      notify('Product deleted.');
      onChanged?.();
    } catch (err: any) {
      notify(err.message || 'Could not delete the product.', 'error');
      load();
    }
  };

  const toggleActive = async (p: Product) => {
    try {
      const res = await apiRequest<{ product: Product }>(`/api/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...p, isActive: !p.isActive }),
      });
      setProducts((prev) => prev.map((x) => (x.id === p.id ? res.product : x)));
      notify(res.product.isActive ? 'Product is now visible on the website.' : 'Product hidden from the website.');
      onChanged?.();
    } catch (err: any) {
      notify(err.message || 'Could not update the product.', 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Product Listings"
        description={`Add, edit and arrange products. The first ${HOMEPAGE_LIMIT} visible products appear on the homepage.`}
        actions={
          <button onClick={() => setEditing('new')} className={btn.gold}>
            <Plus className="w-4 h-4" /> Add product
          </button>
        }
      />

      <div className="relative mb-4">
        <Search className="w-4 h-4 text-[#A0988A] absolute left-3 top-3" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, SKU or fabric"
          className={`${inputCls} pl-9`}
          aria-label="Search products"
        />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-16 flex justify-center text-[#B99A63]">
          <Spinner className="w-7 h-7" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-sm text-red-700">{error}</div>
      ) : shown.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-12 text-center text-sm text-[#736B5E]">
          {products.length === 0 ? 'No products yet. Click “Add product” to create your first listing.' : 'No products match your search.'}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {shown.map((p) => {
            const img = p.images.find((i) => i.isPrimary) || p.images[0];
            const pos = products.findIndex((x) => x.id === p.id);
            return (
              <li key={p.id} className={`bg-white rounded-xl border border-[#EEE9DF] p-3 flex items-center gap-3 ${!p.isActive ? 'opacity-70' : ''}`}>
                {!search && (
                  <div className="flex flex-col gap-1 shrink-0">
                    <button onClick={() => move(p.id, -1)} disabled={pos === 0} className={`${btn.icon} !w-8 !h-8`} aria-label="Move up">
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button onClick={() => move(p.id, 1)} disabled={pos === products.length - 1} className={`${btn.icon} !w-8 !h-8`} aria-label="Move down">
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <button onClick={() => setEditing(p)} className="w-16 h-20 sm:w-20 sm:h-24 rounded-lg overflow-hidden bg-[#F1ECE3] shrink-0 flex items-center justify-center">
                  {img ? <img src={img.imageUrl} alt="" className="w-full h-full object-cover" /> : <ImageOff className="w-5 h-5 text-[#A0988A]" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {homepageIds.has(p.id) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-[#B99A63]/15 text-[#8A6D3B] rounded px-1.5 py-0.5">
                        <Home className="w-3 h-3" /> Homepage
                      </span>
                    )}
                    {!p.isActive && <span className="text-[10px] font-bold uppercase bg-[#EEE9DF] text-[#736B5E] rounded px-1.5 py-0.5">Hidden</span>}
                    {p.stockQuantity <= 0 && <span className="text-[10px] font-bold uppercase bg-red-50 text-red-700 rounded px-1.5 py-0.5">Out of stock</span>}
                  </div>
                  <button onClick={() => setEditing(p)} className="font-semibold text-[#17263D] hover:text-[#B99A63] text-left text-sm sm:text-base line-clamp-1">
                    {p.name}
                  </button>
                  <div className="text-xs text-[#8A8275] truncate">
                    {p.fabricType} · {p.images.length} image{p.images.length === 1 ? '' : 's'} · {p.colors.length} colour{p.colors.length === 1 ? '' : 's'}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-sm">
                    <span className="font-semibold text-[#17263D]">{formatPkr(p.price)}</span>
                    {p.originalPrice && p.originalPrice > p.price && <span className="text-xs text-[#A0988A] line-through">{formatPkr(p.originalPrice)}</span>}
                    <span className="inline-flex items-center gap-0.5 text-xs text-[#736B5E]">
                      <Star className="w-3 h-3 text-[#B99A63] fill-current" /> {p.ratingAvg.toFixed(1)}
                      {p.reviewCount > 0 && ` (${p.reviewCount})`}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-1 shrink-0">
                  <button onClick={() => setEditing(p)} className={btn.icon} title="Edit" aria-label={`Edit ${p.name}`}>
                    <Edit className="w-4 h-4" />
                  </button>
                  <button onClick={() => toggleActive(p)} className={btn.icon} title={p.isActive ? 'Hide from website' : 'Show on website'} aria-label={p.isActive ? 'Hide' : 'Show'}>
                    {p.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button onClick={() => remove(p)} className={`${btn.icon} hover:!text-red-600`} title="Delete" aria-label={`Delete ${p.name}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <ProductEditor
          product={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setProducts((prev) => (isNew ? [saved, ...prev] : prev.map((p) => (p.id === saved.id ? saved : p))));
            setEditing(null);
            onChanged?.();
          }}
        />
      )}
    </div>
  );
}

interface ColorRow {
  key: string;
  colorName: string;
  colorHex: string;
}

function ProductEditor({
  product,
  onClose,
  onSaved,
}: {
  product: Product | null;
  onClose: () => void;
  onSaved: (p: Product, isNew: boolean) => void;
}) {
  const { notify, confirm } = useAdminUi();
  const [form, setForm] = useState({
    name: product?.name || '',
    shortDescription: product?.shortDescription || '',
    description: product?.description || '',
    price: product ? String(product.price) : '',
    originalPrice: product?.originalPrice ? String(product.originalPrice) : '',
    stockQuantity: product ? String(product.stockQuantity) : '50',
    fabricType: product?.fabricType || '',
    sku: product?.sku || '',
    suitLength: product?.suitLength || '4.5 Meters Unstitched',
    ratingAvg: product ? product.ratingAvg : 5,
    reviewCount: product ? String(product.reviewCount) : '0',
    isActive: product ? product.isActive : true,
  });
  const [colors, setColors] = useState<ColorRow[]>(
    (product?.colors || []).map((c) => ({ key: newImageKey(), colorName: c.colorName, colorHex: c.colorHex }))
  );
  const [images, setImages] = useState<ManagedImage[]>(
    (product?.images || []).map((i) => ({ key: newImageKey(), url: i.imageUrl, isPrimary: i.isPrimary }))
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);

  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setTouched(true);
  };
  const uploading = images.some((i) => i.uploading);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Enter a product title.';
    const price = Number(form.price);
    if (!form.price || !Number.isFinite(price) || price <= 0) e.price = 'Enter a price greater than 0.';
    if (form.originalPrice && (!Number.isFinite(Number(form.originalPrice)) || Number(form.originalPrice) < 0)) e.originalPrice = 'Enter a valid amount.';
    if (images.some((i) => i.error)) e.images = 'Remove or replace the images that failed to upload.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const close = async () => {
    if (touched && !(await confirm({ title: 'Discard changes?', message: 'Your unsaved changes to this product will be lost.', confirmLabel: 'Discard' }))) return;
    onClose();
  };

  const save = async () => {
    if (uploading) {
      notify('Please wait for the images to finish uploading.', 'error');
      return;
    }
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
        stockQuantity: Number(form.stockQuantity) || 0,
        reviewCount: Number(form.reviewCount) || 0,
        colors: colors.filter((c) => c.colorName.trim()).map(({ colorName, colorHex }) => ({ colorName: colorName.trim(), colorHex })),
        images: images.map((i) => ({ imageUrl: i.url, isPrimary: i.isPrimary })),
      };
      const res = product
        ? await apiRequest<{ product: Product }>(`/api/admin/products/${product.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : await apiRequest<{ product: Product }>('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
      notify(product ? 'Product saved.' : 'Product added.');
      onSaved(res.product, !product);
    } catch (err: any) {
      notify(err.message || 'Could not save the product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={product ? 'Edit product' : 'Add product'}
      onClose={close}
      wide
      footer={
        <>
          <button onClick={close} className={btn.secondary}>
            Cancel
          </button>
          <button onClick={save} disabled={saving || uploading} className={btn.primary}>
            {(saving || uploading) && <Spinner />}
            {uploading ? 'Uploading images…' : product ? 'Save changes' : 'Add product'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-5">
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-4">
            <Field label="Product title *">
              <input value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} maxLength={160} />
              {errors.name && <span className="text-xs text-red-600">{errors.name}</span>}
            </Field>
            <Field label="Short description" hint="One line shown under the title.">
              <input value={form.shortDescription} onChange={(e) => set({ shortDescription: e.target.value })} className={inputCls} maxLength={400} />
            </Field>
            <Field label="Full description">
              <textarea value={form.description} onChange={(e) => set({ description: e.target.value })} rows={5} className={inputCls} maxLength={5000} />
            </Field>
          </div>

          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-[#17263D]">Images</h3>
              <span className="text-xs text-[#8A8275]">The primary image appears on the homepage card.</span>
            </div>
            <ImageManager
              images={images}
              onChange={(updater) => {
                setImages(updater);
                setTouched(true);
              }}
            />
            {errors.images && <p className="text-xs text-red-600 mt-1">{errors.images}</p>}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price (Rs.) *">
                <input type="number" inputMode="decimal" min="0" value={form.price} onChange={(e) => set({ price: e.target.value })} className={inputCls} />
                {errors.price && <span className="text-xs text-red-600">{errors.price}</span>}
              </Field>
              <Field label="Original price" hint="Optional, shown crossed out.">
                <input type="number" inputMode="decimal" min="0" value={form.originalPrice} onChange={(e) => set({ originalPrice: e.target.value })} className={inputCls} />
                {errors.originalPrice && <span className="text-xs text-red-600">{errors.originalPrice}</span>}
              </Field>
              <Field label="Stock quantity">
                <input type="number" inputMode="numeric" min="0" value={form.stockQuantity} onChange={(e) => set({ stockQuantity: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Fabric type">
                <input value={form.fabricType} onChange={(e) => set({ fabricType: e.target.value })} list="fabric-types" className={inputCls} />
                <datalist id="fabric-types">
                  {FABRIC_SUGGESTIONS.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </Field>
              <Field label="SKU" hint="Leave empty to generate.">
                <input value={form.sku} onChange={(e) => set({ sku: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Suit length">
                <input value={form.suitLength} onChange={(e) => set({ suitLength: e.target.value })} className={inputCls} />
              </Field>
            </div>
            <Toggle checked={form.isActive} onChange={(v) => set({ isActive: v })} label="Visible on the website" />
          </div>

          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#17263D]">Displayed rating</h3>
            <div className="flex flex-wrap items-center gap-3">
              <StarInput value={form.ratingAvg} onChange={(v) => set({ ratingAvg: v })} />
              <input
                type="number"
                min="0"
                max="5"
                step="0.1"
                value={form.ratingAvg}
                onChange={(e) => set({ ratingAvg: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
                className={`${inputCls} !w-20`}
                aria-label="Rating out of 5"
              />
              <span className="text-xs text-[#736B5E]">out of 5</span>
            </div>
            <Field label="Number of reviews shown">
              <input type="number" min="0" value={form.reviewCount} onChange={(e) => set({ reviewCount: e.target.value })} className={`${inputCls} !w-32`} />
            </Field>
          </div>

          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#17263D]">Colours</h3>
              <button
                type="button"
                onClick={() => {
                  setColors((c) => [...c, { key: newImageKey(), colorName: '', colorHex: '#17263D' }]);
                  setTouched(true);
                }}
                className="text-xs font-semibold text-[#17263D] inline-flex items-center gap-1 hover:text-[#B99A63]"
              >
                <Plus className="w-3.5 h-3.5" /> Add colour
              </button>
            </div>
            {colors.length === 0 && <p className="text-xs text-[#8A8275]">No colours added.</p>}
            {colors.map((c, i) => (
              <div key={c.key} className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(c.colorHex) ? c.colorHex : '#17263D'}
                  onChange={(e) => {
                    setColors((list) => list.map((x, j) => (j === i ? { ...x, colorHex: e.target.value } : x)));
                    setTouched(true);
                  }}
                  className="w-11 h-11 rounded-md border border-[#DDD5CA] p-1 bg-white shrink-0 cursor-pointer"
                  aria-label="Colour"
                />
                <input
                  value={c.colorName}
                  onChange={(e) => {
                    setColors((list) => list.map((x, j) => (j === i ? { ...x, colorName: e.target.value } : x)));
                    setTouched(true);
                  }}
                  placeholder="Colour name, e.g. Navy Blue"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => {
                    setColors((list) => list.filter((_, j) => j !== i));
                    setTouched(true);
                  }}
                  className={`${btn.icon} hover:!text-red-600 shrink-0`}
                  aria-label="Remove colour"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
