import React, { useRef, useState } from 'react';
import { Check, ImagePlus, X, AlertCircle } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import { compressImage } from '../../utils/image';

const inputCls =
  'w-full text-xs p-2.5 bg-white border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]';

/**
 * Customer review form with an optional photo. Reviews are held for admin approval,
 * so nothing appears on the site until the owner approves it.
 */
export function ReviewForm({
  productId,
  products,
  onDone,
}: {
  /** Set on a product page: the review is for this product. */
  productId?: number;
  /** On the homepage: lets the customer pick which fabric they bought (optional). */
  products?: { id: number; name: string }[];
  onDone?: () => void;
}) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [pickedProduct, setPickedProduct] = useState('');
  const [photo, setPhoto] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    setError('');
    setPhotoBusy(true);
    try {
      setPhoto(await compressImage(file, 1400, 0.82));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this photo.');
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !text.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await apiRequest('/api/storefront/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: productId ?? (pickedProduct ? Number(pickedProduct) : undefined),
          userName: name,
          userCity: city,
          rating,
          reviewText: text,
          imageDataUrl: photo || undefined,
        }),
      });
      setSuccess(true);
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="p-4 bg-emerald-100 text-emerald-800 rounded-md text-xs flex items-start gap-2">
        <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <span>Thank you! Your review has been received and will appear on the website once it is approved.</span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 text-left">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Your Name</label>
          <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ali Raza" className={inputCls} />
        </div>
        <div>
          <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Your City</label>
          <input type="text" maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Lahore / Islamabad" className={inputCls} />
        </div>
      </div>

      {products && products.length > 0 && (
        <div>
          <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Fabric you bought (optional)</label>
          <select value={pickedProduct} onChange={(e) => setPickedProduct(e.target.value)} className={inputCls}>
            <option value="">Choose a fabric</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Star Rating</label>
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              type="button"
              key={star}
              role="radio"
              aria-checked={rating === star}
              aria-label={`${star} star${star > 1 ? 's' : ''}`}
              onClick={() => setRating(star)}
              className={`p-1 text-lg ${rating >= star ? 'text-[#B99A63]' : 'text-[#CCC]'}`}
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
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tell us about the fabric quality, colour and your experience..."
          className={inputCls}
        />
      </div>

      <div>
        <label className="text-[11px] font-semibold text-[#17263D] block mb-1">Add a Photo (optional)</label>
        {photo ? (
          <div className="relative inline-block">
            <img src={photo} alt="Your review photo" className="w-28 h-28 object-cover rounded-lg border border-[#EEE9DF] bg-white" />
            <button
              type="button"
              onClick={() => setPhoto('')}
              className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#17263D] text-white flex items-center justify-center shadow"
              aria-label="Remove photo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={photoBusy}
            className="flex items-center gap-2 text-xs px-4 py-3 border border-dashed border-[#B99A63] rounded-lg text-[#8A6D3B] bg-white hover:bg-[#FBF8F2] disabled:opacity-60"
          >
            <ImagePlus className="w-4 h-4" />
            {photoBusy ? 'Preparing photo...' : 'Upload a photo of your fabric or suit'}
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => pickPhoto(e.target.files?.[0])}
        />
      </div>

      {error && (
        <div className="p-3 bg-red-50 text-red-700 rounded-md text-xs flex items-start gap-2" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || photoBusy}
        className="btn-navy text-xs py-3 px-6 uppercase tracking-wider font-bold w-full sm:w-auto disabled:opacity-60"
      >
        {submitting ? 'Submitting...' : 'Submit Review'}
      </button>
    </form>
  );
}
