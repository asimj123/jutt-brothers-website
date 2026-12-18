import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Edit, Trash2, Home, Check, MessageSquare, ImagePlus, RefreshCw, X } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import { uploadImage } from '../../utils/image';
import type { Product, Review } from '../../types/fabric';
import { btn, inputCls, Field, Modal, PageHeader, Spinner, StarInput, Toggle, formatDateTime, useAdminUi } from './adminUi';

const STATUS_LABEL: Record<Review['status'], string> = { approved: 'Approved', pending: 'Awaiting approval', rejected: 'Rejected' };
const STATUS_STYLE: Record<Review['status'], string> = {
  approved: 'bg-emerald-50 text-emerald-800',
  pending: 'bg-amber-50 text-amber-800',
  rejected: 'bg-red-50 text-red-700',
};

const Stars = ({ n }: { n: number }) => (
  <span className="text-[#B99A63] tracking-tight" aria-label={`${n} out of 5 stars`}>
    {'★'.repeat(n)}
    <span className="text-[#DDD5CA]">{'★'.repeat(5 - n)}</span>
  </span>
);

export function ReviewsPanel({ onChanged }: { onChanged?: () => void }) {
  const { notify, confirm } = useAdminUi();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'featured' | Review['status']>('all');
  const [editing, setEditing] = useState<Review | 'new' | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [r, p] = await Promise.all([
          apiRequest<{ reviews: Review[] }>('/api/admin/reviews'),
          apiRequest<{ products: Product[] }>('/api/admin/products'),
        ]);
        setReviews(r.reviews || []);
        setProducts(p.products || []);
      } catch (err: any) {
        setError(err?.message || 'Could not load reviews.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const shown = useMemo(
    () => reviews.filter((r) => (filter === 'all' ? true : filter === 'featured' ? r.isFeatured : r.status === filter)),
    [reviews, filter]
  );
  const pendingCount = reviews.filter((r) => r.status === 'pending').length;

  const save = async (r: Partial<Review> & { id?: number }) => {
    const data = r.id
      ? await apiRequest<{ reviews: Review[] }>(`/api/admin/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify(r) })
      : await apiRequest<{ reviews: Review[] }>('/api/admin/reviews', { method: 'POST', body: JSON.stringify(r) });
    setReviews(data.reviews);
    onChanged?.();
  };

  const quick = async (r: Review, patch: Partial<Review>, message: string) => {
    try {
      await save({ ...r, ...patch });
      notify(message);
    } catch (err: any) {
      notify(err.message || 'Could not update the review.', 'error');
    }
  };

  const remove = async (r: Review) => {
    const ok = await confirm({
      title: 'Delete this review?',
      message: (
        <>
          The review by <strong>{r.userName}</strong> will be permanently deleted.
        </>
      ),
      confirmLabel: 'Delete review',
      danger: true,
    });
    if (!ok) return;
    try {
      const data = await apiRequest<{ reviews: Review[] }>(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
      setReviews(data.reviews);
      notify('Review deleted.');
      onChanged?.();
    } catch (err: any) {
      notify(err.message || 'Could not delete the review.', 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Customer Reviews"
        description="Add genuine customer feedback and choose which reviews appear on the homepage."
        actions={
          <button onClick={() => setEditing('new')} className={btn.gold}>
            <Plus className="w-4 h-4" /> Add review
          </button>
        }
      />

      <div className="flex gap-2 overflow-x-auto pb-1 mb-4 -mx-1 px-1">
        {([
          ['all', `All (${reviews.length})`],
          ['featured', `On homepage (${reviews.filter((r) => r.isFeatured).length})`],
          ['pending', `Awaiting approval (${pendingCount})`],
          ['approved', 'Approved'],
          ['rejected', 'Rejected'],
        ] as const).map(([v, l]) => (
          <button
            key={v}
            onClick={() => setFilter(v)}
            className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold border ${
              filter === v ? 'bg-[#17263D] text-white border-[#17263D]' : 'bg-white text-[#17263D] border-[#DDD5CA]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-16 flex justify-center text-[#B99A63]">
          <Spinner className="w-7 h-7" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-sm text-red-700">{error}</div>
      ) : shown.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-12 text-center">
          <MessageSquare className="w-10 h-10 text-[#B99A63] mx-auto mb-3" />
          <p className="text-sm text-[#736B5E]">
            {reviews.length === 0
              ? 'No reviews yet. Add real feedback from your customers, or approve reviews they submit on product pages.'
              : 'No reviews in this view.'}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {shown.map((r) => (
            <li key={r.id} className={`bg-white rounded-xl border p-4 flex flex-col ${r.isFeatured ? 'border-[#B99A63]' : 'border-[#EEE9DF]'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[#17263D]">
                    {r.userName}
                    {r.userCity && <span className="font-normal text-[#8A8275]"> · {r.userCity}</span>}
                  </div>
                  <Stars n={r.rating} />
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className={`text-[10px] font-bold uppercase rounded px-1.5 py-0.5 ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                  {r.isFeatured && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-[#B99A63]/15 text-[#8A6D3B] rounded px-1.5 py-0.5">
                      <Home className="w-3 h-3" /> Homepage
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-3 mt-2">
                {r.imageUrl && (
                  <img src={r.imageUrl} alt={`Photo from ${r.userName}`} className="w-20 h-20 rounded-lg object-cover border border-[#EEE9DF] shrink-0" loading="lazy" />
                )}
                <p className="text-sm text-[#3A3A3A] whitespace-pre-line line-clamp-5 min-w-0">{r.reviewText}</p>
              </div>
              <div className="text-[11px] text-[#8A8275] mt-2">
                {r.productName ? `${r.productName} · ` : ''}
                {formatDateTime(r.createdAt)}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-[#F1ECE3]">
                {r.status !== 'approved' ? (
                  <button onClick={() => quick(r, { status: 'approved' }, 'Review approved.')} className={`${btn.secondary} !py-1.5 !px-3 !text-xs`}>
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                ) : (
                  <Toggle
                    checked={r.isFeatured}
                    onChange={(v) => quick(r, { isFeatured: v }, v ? 'Review now shows on the homepage.' : 'Review removed from the homepage.')}
                    label="Show on homepage"
                  />
                )}
                <div className="ml-auto flex gap-1">
                  <button onClick={() => setEditing(r)} className={btn.icon} aria-label="Edit review" title="Edit">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove(r)} className={`${btn.icon} hover:!text-red-600`} aria-label="Delete review" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ReviewEditor
          review={editing === 'new' ? null : editing}
          products={products}
          onClose={() => setEditing(null)}
          onSave={async (r) => {
            await save(r);
            notify(editing === 'new' ? 'Review added.' : 'Review saved.');
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ReviewEditor({
  review,
  products,
  onClose,
  onSave,
}: {
  review: Review | null;
  products: Product[];
  onClose: () => void;
  onSave: (r: Partial<Review> & { id?: number }) => Promise<void>;
}) {
  const { notify } = useAdminUi();
  const [form, setForm] = useState({
    userName: review?.userName || '',
    userCity: review?.userCity || '',
    rating: review?.rating || 5,
    reviewText: review?.reviewText || '',
    productId: review?.productId ?? null,
    status: review?.status || ('approved' as Review['status']),
    isFeatured: review ? review.isFeatured : true,
    imageUrl: review?.imageUrl || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    if (!form.userName.trim()) return setError('Enter the customer name.');
    if (!form.reviewText.trim()) return setError('Enter the review text.');
    setError('');
    setSaving(true);
    try {
      await onSave({ ...form, id: review?.id });
    } catch (err: any) {
      notify(err.message || 'Could not save the review.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={review ? 'Edit review' : 'Add review'}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={btn.secondary}>
            Cancel
          </button>
          <button onClick={submit} disabled={saving} className={btn.primary}>
            {saving && <Spinner />} {review ? 'Save review' : 'Add review'}
          </button>
        </>
      }
    >
      <div className="bg-white rounded-xl border border-[#EEE9DF] p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Customer name *">
            <input value={form.userName} onChange={(e) => set({ userName: e.target.value })} className={inputCls} maxLength={80} />
          </Field>
          <Field label="City">
            <input value={form.userCity} onChange={(e) => set({ userCity: e.target.value })} className={inputCls} maxLength={60} />
          </Field>
        </div>
        <div>
          <span className="block text-xs font-semibold text-[#17263D] mb-1.5">Stars</span>
          <StarInput value={form.rating} onChange={(v) => set({ rating: v })} size="w-8 h-8" />
        </div>
        <Field label="Review *">
          <textarea value={form.reviewText} onChange={(e) => set({ reviewText: e.target.value })} rows={5} className={inputCls} maxLength={2000} />
        </Field>
        <ReviewPhoto url={form.imageUrl} onChange={(imageUrl) => set({ imageUrl })} />
        <Field label="Product (optional)">
          <select
            value={form.productId ?? ''}
            onChange={(e) => set({ productId: e.target.value ? Number(e.target.value) : null })}
            className={inputCls}
          >
            <option value="">General store review</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={(e) => set({ status: e.target.value as Review['status'] })} className={inputCls}>
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        {form.status === 'approved' ? (
          <Toggle checked={form.isFeatured} onChange={(v) => set({ isFeatured: v })} label="Show on homepage" />
        ) : (
          <p className="text-xs text-[#8A8275]">Only approved reviews can be shown on the homepage.</p>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

/** Optional customer photo for a review (e.g. the stitched suit or the parcel). */
function ReviewPhoto({ url, onChange }: { url: string; onChange: (url: string) => void }) {
  const { notify } = useAdminUi();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file, 1400));
    } catch (err: any) {
      notify(err?.message || 'Upload failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="block text-xs font-semibold text-[#17263D] mb-1.5">Customer photo (optional)</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="w-24 h-24 rounded-lg bg-[#F1ECE3] border border-dashed border-[#CFC5B4] overflow-hidden shrink-0 flex items-center justify-center hover:border-[#B99A63]"
          aria-label={url ? 'Replace photo' : 'Upload photo'}
        >
          {busy ? (
            <Spinner className="w-6 h-6 text-[#B99A63]" />
          ) : url ? (
            <img src={url} alt="Review photo" className="w-full h-full object-cover" />
          ) : (
            <ImagePlus className="w-7 h-7 text-[#A0988A]" />
          )}
        </button>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className={`${btn.secondary} !py-2`}>
            {url ? <RefreshCw className="w-4 h-4" /> : <ImagePlus className="w-4 h-4" />} {url ? 'Replace photo' : 'Upload photo'}
          </button>
          {url && (
            <button type="button" onClick={() => onChange('')} disabled={busy} className={`${btn.secondary} !py-2`}>
              <X className="w-4 h-4" /> Remove photo
            </button>
          )}
        </div>
      </div>
      <span className="block text-[11px] text-[#8A8275] mt-1">A picture the customer sent, e.g. their stitched suit. JPG, PNG or WebP.</span>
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
