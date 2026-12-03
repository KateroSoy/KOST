import React, { useRef, useState } from 'react';
import { ImageSquare, Plus, Trash, Star, ArrowLeft, ArrowRight, SpinnerGap, UploadSimple } from '@phosphor-icons/react';
import { uploadImage } from '../api';

async function uploadAll(files: File[], onEach: (url: string) => void): Promise<string | null> {
  for (const file of files) {
    try {
      onEach(await uploadImage(file));
    } catch (error) {
      return error instanceof Error ? error.message : 'Gambar gagal diunggah.';
    }
  }
  return null;
}

/* =========================================================================
 * Multi-image field: grid of thumbnails, first image is the cover.
 * ========================================================================= */
interface ImageGalleryFieldProps {
  images: string[];
  onChange: (images: string[]) => void;
  max?: number;
  label?: string;
  hint?: string;
  coverLabel?: string;
}

export function ImageGalleryField({ images, onChange, max = 12, label, hint, coverLabel = 'Sampul' }: ImageGalleryFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState('');
  // Uploads finish one by one; keep a live copy so each append sees the previous ones.
  const latest = useRef(images);
  latest.current = images;

  const remaining = max - images.length;

  const handleFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList || []).slice(0, Math.max(0, remaining));
    if (inputRef.current) inputRef.current.value = '';
    if (files.length === 0) return;
    setError('');
    setUploading(files.length);
    const failure = await uploadAll(files, (url) => {
      latest.current = [...latest.current, url];
      onChange(latest.current);
      setUploading(n => Math.max(0, n - 1));
    });
    setUploading(0);
    if (failure) setError(failure);
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const makeCover = (index: number) => {
    if (index === 0) return;
    const next = [...images];
    const [picked] = next.splice(index, 1);
    onChange([picked, ...next]);
  };

  return (
    <div className="space-y-2">
      {(label || hint) && (
        <div className="flex items-end justify-between gap-2">
          {label && <label className="block font-bold text-[#171A18] text-xs">{label}</label>}
          <span className="text-[10px] text-[#6E746F] shrink-0">{images.length}/{max}</span>
        </div>
      )}
      {hint && <p className="text-[10px] text-[#6E746F] leading-relaxed -mt-1">{hint}</p>}

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {images.map((src, index) => (
          <div key={`${src}-${index}`} className="relative group aspect-square rounded-xl overflow-hidden bg-zinc-100 border border-[rgba(23,59,48,0.10)]">
            <img src={src} alt={`Foto ${index + 1}`} className="w-full h-full object-cover" loading="lazy" />
            {index === 0 && (
              <span className="absolute top-1.5 left-1.5 bg-[#173B30] text-[#F5F1E8] text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-sm">
                {coverLabel}
              </span>
            )}
            {/* Always visible on touch screens, revealed on hover for pointer devices */}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-0.5 p-1 bg-gradient-to-t from-black/70 to-transparent sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
              <div className="flex gap-0.5">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Geser ke kiri" className="h-6 w-6 rounded-md bg-white/90 text-[#173B30] flex items-center justify-center disabled:opacity-30 cursor-pointer">
                  <ArrowLeft className="h-3 w-3" weight="bold" />
                </button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === images.length - 1} aria-label="Geser ke kanan" className="h-6 w-6 rounded-md bg-white/90 text-[#173B30] flex items-center justify-center disabled:opacity-30 cursor-pointer">
                  <ArrowRight className="h-3 w-3" weight="bold" />
                </button>
              </div>
              <div className="flex gap-0.5">
                {index !== 0 && (
                  <button type="button" onClick={() => makeCover(index)} aria-label="Jadikan sampul" title="Jadikan sampul" className="h-6 w-6 rounded-md bg-white/90 text-amber-600 flex items-center justify-center cursor-pointer">
                    <Star className="h-3 w-3" weight="fill" />
                  </button>
                )}
                <button type="button" onClick={() => onChange(images.filter((_, i) => i !== index))} aria-label="Hapus foto" className="h-6 w-6 rounded-md bg-white/90 text-rose-600 flex items-center justify-center cursor-pointer">
                  <Trash className="h-3 w-3" weight="bold" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {Array.from({ length: uploading }).map((_, i) => (
          <div key={`uploading-${i}`} className="aspect-square rounded-xl bg-white border border-dashed border-[rgba(23,59,48,0.25)] flex flex-col items-center justify-center gap-1 text-[#6E746F]">
            <SpinnerGap className="h-5 w-5 animate-spin text-[#173B30]" />
            <span className="text-[9px] font-semibold">Mengunggah</span>
          </div>
        ))}

        {remaining > uploading && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="aspect-square rounded-xl bg-white border border-dashed border-[rgba(23,59,48,0.30)] hover:border-[#173B30] hover:bg-[#F5F1E8] transition-colors flex flex-col items-center justify-center gap-1 text-[#173B30] cursor-pointer"
          >
            <Plus className="h-5 w-5" weight="bold" />
            <span className="text-[10px] font-bold">Tambah Foto</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {error && <p role="alert" className="text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg">{error}</p>}
    </div>
  );
}

/* =========================================================================
 * Single image field (hero banner, custom section image).
 * ========================================================================= */
interface SingleImageFieldProps {
  value?: string | null;
  onChange: (url: string | null) => void;
  label?: string;
  hint?: string;
  aspect?: string;
  placeholder?: string;
}

export function SingleImageField({ value, onChange, label, hint, aspect = 'aspect-[16/9]', placeholder }: SingleImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (inputRef.current) inputRef.current.value = '';
    if (!file) return;
    setError('');
    setUploading(true);
    const failure = await uploadAll([file], (url) => onChange(url));
    setUploading(false);
    if (failure) setError(failure);
  };

  return (
    <div className="space-y-2">
      {label && <label className="block font-bold text-[#171A18] text-xs">{label}</label>}
      {hint && <p className="text-[10px] text-[#6E746F] leading-relaxed -mt-1">{hint}</p>}

      <div className={`relative w-full ${aspect} rounded-xl overflow-hidden border border-dashed border-[rgba(23,59,48,0.25)] bg-white`}>
        {value ? (
          <img src={value} alt={label || 'Gambar'} className="w-full h-full object-cover" />
        ) : placeholder ? (
          <img src={placeholder} alt="" className="w-full h-full object-cover opacity-40 grayscale" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#A8B7A1] gap-1">
            <ImageSquare className="h-8 w-8" weight="duotone" />
            <span className="text-[10px] font-semibold">Belum ada gambar</span>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center gap-2 text-xs font-bold text-[#173B30]">
            <SpinnerGap className="h-5 w-5 animate-spin" /> Mengunggah...
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 rounded-lg bg-[#173B30] text-[#F5F1E8] text-[11px] font-bold flex items-center gap-1.5 hover:bg-[#0f2720] disabled:opacity-60 cursor-pointer"
        >
          <UploadSimple className="h-3.5 w-3.5" weight="bold" /> {value ? 'Ganti Gambar' : 'Unggah Gambar'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={uploading}
            className="px-3 py-2 rounded-lg border border-[rgba(23,59,48,0.20)] text-[11px] font-bold text-rose-700 bg-white hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash className="h-3.5 w-3.5" weight="bold" /> Hapus
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files)}
      />
      {error && <p role="alert" className="text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg">{error}</p>}
    </div>
  );
}
