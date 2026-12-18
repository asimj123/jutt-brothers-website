import { apiRequest } from './api';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`"${file.name}" could not be read as an image.`));
    };
    img.src = url;
  });
}

/**
 * Resizes and compresses an image in the browser before upload, so phone photos
 * (often 5–10 MB) become a fast-loading ~200–500 KB file.
 */
export async function compressImage(file: File, maxSize = 1800, quality = 0.85): Promise<string> {
  if (!ACCEPTED.includes(file.type)) {
    throw new Error(`"${file.name}" is not a supported image. Use JPG, PNG or WebP.`);
  }
  if (file.size > 25 * 1024 * 1024) throw new Error(`"${file.name}" is larger than 25 MB.`);
  const img = await loadImage(file);
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not process this image.');
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
  if (!keepAlpha) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  const type = keepAlpha ? 'image/webp' : 'image/jpeg';
  let dataUrl = canvas.toDataURL(type, quality);
  // Safari may not support WebP encoding and silently returns PNG; fall back to JPEG.
  if (!dataUrl.startsWith(`data:${type}`)) dataUrl = canvas.toDataURL('image/jpeg', quality);
  // Keep the upload comfortably under the server limit.
  if (dataUrl.length > 3_800_000) dataUrl = canvas.toDataURL('image/jpeg', 0.7);
  return dataUrl;
}

/** Compresses and uploads an image; returns its permanent URL (e.g. /api/media/42). */
export async function uploadImage(file: File, maxSize?: number): Promise<string> {
  const dataUrl = await compressImage(file, maxSize);
  const res = await apiRequest<{ url: string }>('/api/admin/media', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.url;
}
