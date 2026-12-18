import React, { useEffect, useRef, useState } from 'react';
import { Plus, Edit, Trash2, Star, ArrowUp, ArrowDown, Eye, EyeOff, Upload, RefreshCw, X, ImageIcon } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import { uploadImage } from '../../utils/image';
import type { HomepageBanner } from '../../types/fabric';
import { HeroSlide } from '../../components/home/HeroBanner';
import { btn, inputCls, Field, Modal, PageHeader, Spinner, Toggle, useAdminUi } from './adminUi';

const DEFAULT_FEATURES = ['Premium Quality', 'Long Lasting Fabric', 'Ultimate Comfort', 'Trendy Collection'];

const blankBanner = (): HomepageBanner => ({
  id: 0,
  eyebrow: 'PREMIUM PAKISTANI FABRICS',
  heading: 'Style with\nPremium Fabrics',
  subheading: 'Boski • Cotton • Wash & Wear • and More...',
  features: [...DEFAULT_FEATURES],
  buttonText1: 'Shop Now',
  buttonLink1: '/shop',
  buttonText2: '',
  buttonLink2: '',
  desktopImageUrl: '',
  mobileImageUrl: '',
  badgeText: '',
  desktopPosition: '50% 50%',
  mobilePosition: '70% 50%',
  overlayOpacity: 20,
  isPrimary: false,
  sortOrder: 0,
  isActive: true,
});

const parsePos = (pos?: string) => {
  const m = /^(\d{1,3})% (\d{1,3})%$/.exec(pos || '');
  return m ? [Number(m[1]), Number(m[2])] : [50, 50];
};

export function BannersPanel({ onChanged }: { onChanged?: () => void }) {
  const { notify, confirm } = useAdminUi();
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<HomepageBanner | null>(null);

  const load = async () => {
    try {
      const data = await apiRequest<{ banners: HomepageBanner[] }>('/api/admin/banners');
      setBanners(data.banners || []);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Could not load banners.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const apply = (list: HomepageBanner[]) => {
    setBanners(list);
    onChanged?.();
  };

  const setPrimary = async (b: HomepageBanner) => {
    try {
      const data = await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${b.id}/primary`, { method: 'POST' });
      apply(data.banners);
      notify('Primary banner updated. It now shows first.');
    } catch (err: any) {
      notify(err.message || 'Could not set the primary banner.', 'error');
    }
  };

  const move = async (id: number, delta: number) => {
    const idx = banners.findIndex((b) => b.id === id);
    const to = idx + delta;
    if (idx < 0 || to < 0 || to >= banners.length) return;
    const next = [...banners];
    const [item] = next.splice(idx, 1);
    next.splice(to, 0, item);
    const prev = banners;
    setBanners(next);
    try {
      const data = await apiRequest<{ banners: HomepageBanner[] }>('/api/admin/banners/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids: next.map((b) => b.id) }),
      });
      apply(data.banners);
    } catch (err: any) {
      setBanners(prev);
      notify(err.message || 'Could not reorder banners.', 'error');
    }
  };

  const toggleActive = async (b: HomepageBanner) => {
    try {
      const data = await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${b.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...b, isActive: !b.isActive }),
      });
      apply(data.banners);
      notify(b.isActive ? 'Banner hidden from the homepage.' : 'Banner is live on the homepage.');
    } catch (err: any) {
      notify(err.message || 'Could not update the banner.', 'error');
    }
  };

  const remove = async (b: HomepageBanner) => {
    const ok = await confirm({
      title: 'Delete this banner?',
      message: 'The banner and its images will be permanently removed and will not come back.',
      confirmLabel: 'Delete banner',
      danger: true,
    });
    if (!ok) return;
    try {
      const data = await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${b.id}`, { method: 'DELETE' });
      apply(data.banners);
      notify('Banner deleted.');
    } catch (err: any) {
      notify(err.message || 'Could not delete the banner.', 'error');
    }
  };

  const activeCount = banners.filter((b) => b.isActive).length;

  return (
    <div>
      <PageHeader
        title="Hero Banners"
        description={
          activeCount > 1
            ? `${activeCount} live banners slide automatically every 5 seconds. The primary banner shows first, and its text and buttons stay fixed while only the photos slide.`
            : 'With one live banner it shows as a static image. Add more to create a slider (changes every 5 seconds).'
        }
        actions={
          <button onClick={() => setEditing(blankBanner())} className={btn.gold}>
            <Plus className="w-4 h-4" /> Add banner
          </button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-16 flex justify-center text-[#B99A63]">
          <Spinner className="w-7 h-7" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-sm text-red-700">{error}</div>
      ) : banners.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-12 text-center space-y-3">
          <ImageIcon className="w-10 h-10 text-[#B99A63] mx-auto" />
          <p className="text-sm text-[#736B5E]">No banners. The homepage shows the built-in default hero until you add one.</p>
          <button onClick={() => setEditing(blankBanner())} className={btn.primary}>
            <Plus className="w-4 h-4" /> Add your first banner
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {banners.map((b, i) => (
            <div key={b.id} className={`bg-white rounded-xl border overflow-hidden ${b.isPrimary ? 'border-[#B99A63]' : 'border-[#EEE9DF]'}`}>
              <div className="relative aspect-[16/7] bg-[#0A111C] overflow-hidden">
                <div className="absolute inset-0 origin-top-left pointer-events-none" style={{ width: '250%', height: '250%', transform: 'scale(0.4)' }}>
                  <HeroSlide banner={b} onNavigate={() => {}} preview />
                </div>
                <div className="absolute top-2 left-2 flex gap-1.5">
                  {b.isPrimary && (
                    <span className="inline-flex items-center gap-1 bg-[#B99A63] text-[#17263D] text-[10px] font-bold uppercase rounded px-2 py-1">
                      <Star className="w-3 h-3 fill-current" /> Primary
                    </span>
                  )}
                  {!b.isActive && <span className="bg-white/90 text-[#736B5E] text-[10px] font-bold uppercase rounded px-2 py-1">Hidden</span>}
                </div>
              </div>
              <div className="p-3 flex flex-wrap items-center gap-2 justify-between">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-[#17263D] truncate">{b.heading.replace(/\n/g, ' ') || 'Untitled banner'}</div>
                  <div className="text-xs text-[#8A8275]">Position {i + 1}{b.isPrimary ? ' · shows first' : ''}</div>
                </div>
                {b.isPrimary ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6D3B] bg-[#B99A63]/15 rounded-md px-3 py-2">
                    <Star className="w-3.5 h-3.5 fill-current" /> Primary banner
                  </span>
                ) : (
                  <button onClick={() => setPrimary(b)} className={`${btn.secondary} !py-2 !px-3 !text-xs`}>
                    <Star className="w-3.5 h-3.5" /> Set as primary
                  </button>
                )}
                <div className="flex flex-wrap gap-1">
                  <button onClick={() => move(b.id, -1)} disabled={i === 0} className={btn.icon} aria-label="Move earlier" title="Move earlier">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button onClick={() => move(b.id, 1)} disabled={i === banners.length - 1} className={btn.icon} aria-label="Move later" title="Move later">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button onClick={() => toggleActive(b)} className={btn.icon} title={b.isActive ? 'Hide' : 'Show'} aria-label={b.isActive ? 'Hide banner' : 'Show banner'}>
                    {b.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button onClick={() => setEditing(b)} className={btn.icon} title="Edit" aria-label="Edit banner">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove(b)} className={`${btn.icon} hover:!text-red-600`} title="Delete" aria-label="Delete banner">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <BannerEditor
          banner={editing}
          onClose={() => setEditing(null)}
          onSaved={(list) => {
            apply(list);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ImagePicker({
  label,
  hint,
  url,
  onChange,
  optional,
}: {
  label: string;
  hint: string;
  url: string;
  onChange: (url: string) => void;
  optional?: boolean;
}) {
  const { notify } = useAdminUi();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file, 2200));
    } catch (err: any) {
      notify(err?.message || 'Upload failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="block text-xs font-semibold text-[#17263D] mb-1.5">{label}</span>
      <div className="flex items-center gap-3">
        <div className="w-28 h-16 rounded-md bg-[#F1ECE3] border border-[#EEE9DF] overflow-hidden shrink-0 flex items-center justify-center">
          {busy ? <Spinner className="w-5 h-5 text-[#B99A63]" /> : url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <ImageIcon className="w-5 h-5 text-[#A0988A]" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className={`${btn.secondary} !py-2`}>
            {url ? <RefreshCw className="w-4 h-4" /> : <Upload className="w-4 h-4" />} {url ? 'Replace' : 'Upload'}
          </button>
          {url && optional && (
            <button type="button" onClick={() => onChange('')} className={`${btn.secondary} !py-2`}>
              <X className="w-4 h-4" /> Remove
            </button>
          )}
        </div>
      </div>
      <span className="block text-[11px] text-[#8A8275] mt-1">{hint}</span>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function PositionControl({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  const [x, y] = parsePos(value);
  return (
    <div>
      <span className="block text-xs font-semibold text-[#17263D] mb-1.5">{label}</span>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-[11px] text-[#736B5E]">
          Left ↔ Right ({x}%)
          <input type="range" min={0} max={100} value={x} onChange={(e) => onChange(`${e.target.value}% ${y}%`)} className="w-full accent-[#B99A63]" />
        </label>
        <label className="text-[11px] text-[#736B5E]">
          Top ↕ Bottom ({y}%)
          <input type="range" min={0} max={100} value={y} onChange={(e) => onChange(`${x}% ${e.target.value}%`)} className="w-full accent-[#B99A63]" />
        </label>
      </div>
    </div>
  );
}

function BannerEditor({
  banner,
  onClose,
  onSaved,
}: {
  banner: HomepageBanner;
  onClose: () => void;
  onSaved: (list: HomepageBanner[]) => void;
}) {
  const { notify } = useAdminUi();
  const [form, setForm] = useState<HomepageBanner>({ ...banner, features: [...(banner.features || [])] });
  const [saving, setSaving] = useState(false);
  const [previewMobile, setPreviewMobile] = useState(false);
  const set = (patch: Partial<HomepageBanner>) => setForm((f) => ({ ...f, ...patch }));
  const isNew = !banner.id;

  const save = async () => {
    if (!form.desktopImageUrl) {
      notify('Upload a banner image first.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, features: form.features.map((f) => f.trim()).filter(Boolean) };
      const data = isNew
        ? await apiRequest<{ banners: HomepageBanner[] }>('/api/admin/banners', { method: 'POST', body: JSON.stringify(payload) })
        : await apiRequest<{ banners: HomepageBanner[] }>(`/api/admin/banners/${banner.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      notify(isNew ? 'Banner added.' : 'Banner saved.');
      onSaved(data.banners);
    } catch (err: any) {
      notify(err.message || 'Could not save the banner.', 'error');
    } finally {
      setSaving(false);
    }
  };


  return (
    <Modal
      title={isNew ? 'Add hero banner' : 'Edit hero banner'}
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose} className={btn.secondary}>
            Cancel
          </button>
          <button onClick={save} disabled={saving} className={btn.primary}>
            {saving && <Spinner />} {isNew ? 'Add banner' : 'Save banner'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Live preview */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8A8275]">Live preview</span>
            <div className="inline-flex rounded-md border border-[#DDD5CA] overflow-hidden text-xs">
              <button onClick={() => setPreviewMobile(false)} className={`px-3 py-1.5 ${!previewMobile ? 'bg-[#17263D] text-white' : 'bg-white'}`}>
                Desktop
              </button>
              <button onClick={() => setPreviewMobile(true)} className={`px-3 py-1.5 ${previewMobile ? 'bg-[#17263D] text-white' : 'bg-white'}`}>
                Phone crop
              </button>
            </div>
          </div>
          {form.desktopImageUrl ? (
            previewMobile ? (
              <PhonePreview banner={form} />
            ) : (
              <div className="relative bg-[#0A111C] overflow-hidden rounded-lg aspect-[16/7]">
                <div className="absolute inset-0 origin-top-left pointer-events-none" style={{ width: '250%', height: '250%', transform: 'scale(0.4)' }}>
                  <HeroSlide banner={form} onNavigate={() => {}} preview />
                </div>
              </div>
            )
          ) : (
            <div className="aspect-[16/7] rounded-lg border-2 border-dashed border-[#DDD5CA] flex items-center justify-center text-sm text-[#8A8275] text-center p-4">
              Upload a banner image to see the preview.
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-4">
            <h3 className="text-sm font-bold text-[#17263D]">Images</h3>
            <ImagePicker
              label="Banner image *"
              hint="Landscape photo, at least 1920×800. Keep the model on the right; text sits on the left."
              url={form.desktopImageUrl}
              onChange={(url) => set({ desktopImageUrl: url })}
            />
            <ImagePicker
              label="Phone image (optional)"
              hint="Portrait photo for phones. If empty, the banner image is cropped automatically."
              url={form.mobileImageUrl}
              onChange={(url) => set({ mobileImageUrl: url })}
              optional
            />
            <PositionControl label="Desktop focus point" value={form.desktopPosition} onChange={(v) => set({ desktopPosition: v })} />
            <PositionControl label="Phone focus point" value={form.mobilePosition} onChange={(v) => set({ mobilePosition: v })} />
            <Toggle checked={form.isActive} onChange={(v) => set({ isActive: v })} label="Show on homepage" />
          </div>

          <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-4">
            <h3 className="text-sm font-bold text-[#17263D]">Text & buttons</h3>
            <Field label="Small heading (eyebrow)">
              <input value={form.eyebrow} onChange={(e) => set({ eyebrow: e.target.value })} className={inputCls} maxLength={80} />
            </Field>
            <Field label="Main heading" hint="Press Enter for a new line. The last line is shown in gold.">
              <textarea value={form.heading} onChange={(e) => set({ heading: e.target.value })} rows={2} className={inputCls} maxLength={120} />
            </Field>
            <Field label="Description">
              <textarea value={form.subheading} onChange={(e) => set({ subheading: e.target.value })} rows={2} className={inputCls} maxLength={240} />
            </Field>
            <div>
              <span className="block text-xs font-semibold text-[#17263D] mb-1.5">Feature highlights</span>
              <div className="space-y-2">
                {form.features.map((f, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={f}
                      onChange={(e) => set({ features: form.features.map((x, j) => (j === i ? e.target.value : x)) })}
                      className={inputCls}
                      maxLength={40}
                    />
                    <button
                      type="button"
                      onClick={() => set({ features: form.features.filter((_, j) => j !== i) })}
                      className={`${btn.icon} shrink-0 hover:!text-red-600`}
                      aria-label="Remove feature"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {form.features.length < 4 && (
                  <button type="button" onClick={() => set({ features: [...form.features, ''] })} className="text-xs font-semibold text-[#17263D] inline-flex items-center gap-1 hover:text-[#B99A63]">
                    <Plus className="w-3.5 h-3.5" /> Add feature
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Main button text">
                <input value={form.buttonText1} onChange={(e) => set({ buttonText1: e.target.value })} className={inputCls} maxLength={40} />
              </Field>
              <Field label="Main button link">
                <input value={form.buttonLink1} onChange={(e) => set({ buttonLink1: e.target.value })} placeholder="/shop" className={inputCls} />
              </Field>
              <Field label="Second button (optional)">
                <input value={form.buttonText2} onChange={(e) => set({ buttonText2: e.target.value })} className={inputCls} maxLength={40} />
              </Field>
              <Field label="Second button link">
                <input value={form.buttonLink2} onChange={(e) => set({ buttonLink2: e.target.value })} placeholder="/contact" className={inputCls} />
              </Field>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function PhonePreview({ banner }: { banner: HomepageBanner }) {
  const lines = banner.heading.split('\n').filter((l) => l.trim());
  return (
    <div className="relative mx-auto w-[240px] aspect-[9/15] rounded-[22px] border-[6px] border-[#17263D] overflow-hidden bg-[#0A111C]">
      <img
        src={banner.mobileImageUrl || banner.desktopImageUrl}
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
        style={{ objectPosition: banner.mobilePosition || '72% 50%' }}
      />
      <div className="absolute inset-x-0 bottom-0 p-3 text-white text-left">
        <div className="text-[7px] tracking-[0.25em] text-[#D9BC84] uppercase">{banner.eyebrow}</div>
        <div className="font-serif text-lg leading-tight mt-1">
          {lines.map((l, i) => (
            <span key={i} className={`block ${i === lines.length - 1 && lines.length > 1 ? 'italic text-[#D9BC84]' : ''}`}>
              {l}
            </span>
          ))}
        </div>
        <div className="text-[8px] text-white/85 mt-1">{banner.subheading}</div>
        {banner.buttonText1 && (
          <span className="inline-block mt-2 bg-[#B99A63] text-[#17263D] text-[7px] font-bold uppercase tracking-widest px-3 py-1.5">
            {banner.buttonText1} →
          </span>
        )}
      </div>
    </div>
  );
}
