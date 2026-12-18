import React, { useRef, useState } from 'react';
import { Plus, Star, Trash2, RefreshCw, GripVertical, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { uploadImage } from '../../utils/image';
import { Spinner, useAdminUi } from './adminUi';

export interface ManagedImage {
  key: string;
  url: string;
  isPrimary: boolean;
  uploading?: boolean;
  error?: string;
}

let keySeq = 0;
export const newImageKey = () => `img-${Date.now()}-${keySeq++}`;

/**
 * Multi-image manager: add with (+) or drag files in, replace, delete,
 * drag-and-drop (or arrows on touch screens) to reorder, and pick the primary image.
 */
export function ImageManager({
  images,
  onChange,
}: {
  images: ManagedImage[];
  onChange: (updater: (prev: ManagedImage[]) => ManagedImage[]) => void;
}) {
  const { notify } = useAdminUi();
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceKey = useRef<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);

  const ensurePrimary = (list: ManagedImage[]) => {
    if (list.length > 0 && !list.some((i) => i.isPrimary)) list[0] = { ...list[0], isPrimary: true };
    return list;
  };

  const uploadInto = async (key: string, file: File) => {
    try {
      const url = await uploadImage(file);
      onChange((prev) => prev.map((i) => (i.key === key ? { ...i, url, uploading: false, error: undefined } : i)));
    } catch (err: any) {
      notify(err?.message || 'Image upload failed.', 'error');
      onChange((prev) => prev.map((i) => (i.key === key ? { ...i, uploading: false, error: err?.message || 'Upload failed' } : i)));
    }
  };

  const addFiles = (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) return;
    const entries = list.map((file) => ({ key: newImageKey(), file, preview: URL.createObjectURL(file) }));
    onChange((prev) =>
      ensurePrimary([...prev, ...entries.map((e) => ({ key: e.key, url: e.preview, isPrimary: false, uploading: true }))])
    );
    entries.forEach((e) => uploadInto(e.key, e.file));
  };

  const replace = (key: string, file: File) => {
    onChange((prev) => prev.map((i) => (i.key === key ? { ...i, url: URL.createObjectURL(file), uploading: true, error: undefined } : i)));
    uploadInto(key, file);
  };

  const remove = (key: string) => onChange((prev) => ensurePrimary(prev.filter((i) => i.key !== key)));
  const makePrimary = (key: string) => onChange((prev) => prev.map((i) => ({ ...i, isPrimary: i.key === key })));
  const move = (key: string, delta: number) =>
    onChange((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      const to = idx + delta;
      if (idx < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(to, 0, item);
      return next;
    });
  const moveTo = (fromKey: string, toKey: string) =>
    onChange((prev) => {
      const from = prev.findIndex((i) => i.key === fromKey);
      const to = prev.findIndex((i) => i.key === toKey);
      if (from < 0 || to < 0 || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setFileDragOver(true);
        }
      }}
      onDragLeave={() => setFileDragOver(false)}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          setFileDragOver(false);
          addFiles(e.dataTransfer.files);
        }
      }}
      className={`rounded-xl border-2 border-dashed p-3 transition-colors ${fileDragOver ? 'border-[#B99A63] bg-[#B99A63]/5' : 'border-transparent'}`}
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {images.map((img, index) => (
          <div
            key={img.key}
            draggable={!img.uploading}
            onDragStart={(e) => {
              setDragKey(img.key);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', img.key);
            }}
            onDragEnd={() => {
              setDragKey(null);
              setOverKey(null);
            }}
            onDragOver={(e) => {
              if (dragKey) {
                e.preventDefault();
                setOverKey(img.key);
              }
            }}
            onDrop={(e) => {
              if (dragKey) {
                e.preventDefault();
                e.stopPropagation();
                moveTo(dragKey, img.key);
                setDragKey(null);
                setOverKey(null);
              }
            }}
            className={`group relative rounded-lg overflow-hidden bg-[#F1ECE3] border-2 aspect-[4/5] ${
              img.isPrimary ? 'border-[#B99A63]' : 'border-[#EEE9DF]'
            } ${overKey === img.key && dragKey !== img.key ? 'ring-2 ring-[#17263D]' : ''} ${dragKey === img.key ? 'opacity-40' : ''}`}
          >
            <img src={img.url} alt={`Product image ${index + 1}`} className="w-full h-full object-cover" draggable={false} />

            {img.uploading && (
              <div className="absolute inset-0 bg-white/70 flex items-center justify-center text-[#17263D]">
                <Spinner className="w-6 h-6" />
              </div>
            )}
            {img.error && (
              <div className="absolute inset-0 bg-red-50/90 flex flex-col items-center justify-center text-center p-2 text-xs text-red-700">
                <AlertCircle className="w-5 h-5 mb-1" /> Upload failed. Replace or delete.
              </div>
            )}

            <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
              <span className="hidden sm:inline-flex w-7 h-7 rounded bg-white/90 items-center justify-center text-[#736B5E] cursor-grab" title="Drag to reorder">
                <GripVertical className="w-4 h-4" />
              </span>
              {img.isPrimary ? (
                <span className="inline-flex items-center gap-1 bg-[#B99A63] text-[#17263D] text-[10px] font-bold uppercase rounded px-1.5 py-1">
                  <Star className="w-3 h-3 fill-current" /> Primary
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => makePrimary(img.key)}
                  className="inline-flex items-center gap-1 bg-white/90 text-[#17263D] text-[10px] font-bold uppercase rounded px-1.5 py-1 hover:bg-[#B99A63]"
                  title="Use as the main image on product cards"
                >
                  <Star className="w-3 h-3" /> Set primary
                </button>
              )}
            </div>

            <div className="absolute bottom-0 inset-x-0 p-1.5 flex items-center justify-between gap-1 bg-gradient-to-t from-black/60 to-transparent">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => move(img.key, -1)}
                  disabled={index === 0}
                  className="w-7 h-7 rounded bg-white/90 flex items-center justify-center text-[#17263D] disabled:opacity-30"
                  aria-label="Move left"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(img.key, 1)}
                  disabled={index === images.length - 1}
                  className="w-7 h-7 rounded bg-white/90 flex items-center justify-center text-[#17263D] disabled:opacity-30"
                  aria-label="Move right"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    replaceKey.current = img.key;
                    replaceInput.current?.click();
                  }}
                  className="w-7 h-7 rounded bg-white/90 flex items-center justify-center text-[#17263D]"
                  title="Replace image"
                  aria-label="Replace image"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(img.key)}
                  className="w-7 h-7 rounded bg-white/90 flex items-center justify-center text-red-600"
                  title="Delete image"
                  aria-label="Delete image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => addInput.current?.click()}
          className="aspect-[4/5] rounded-lg border-2 border-dashed border-[#DDD5CA] hover:border-[#B99A63] hover:bg-[#B99A63]/5 flex flex-col items-center justify-center gap-1.5 text-[#736B5E] hover:text-[#17263D] transition-colors"
        >
          <span className="w-11 h-11 rounded-full bg-[#F1ECE3] flex items-center justify-center">
            <Plus className="w-6 h-6" />
          </span>
          <span className="text-xs font-semibold">Add images</span>
          <span className="text-[10px] text-[#A0988A] px-2 text-center">or drag files here</span>
        </button>
      </div>

      <input
        ref={addInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && replaceKey.current) replace(replaceKey.current, file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
