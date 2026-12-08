import React, { useRef, useState } from 'react';
import { ImagePlus, X, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { compressImage } from './ImageUploader';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

/**
 * Several extra photos (front, back, side views...). Select many files at once,
 * reorder with the arrows, remove with ×. Photos are compressed before saving.
 */
export const MultiImageUploader = ({ label, hint, value = [], onChange, max = 8 }) => {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const photos = Array.isArray(value) ? value : [];
  const remaining = Math.max(0, max - photos.length);

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((file) => ACCEPTED_TYPES.includes(file.type));
    if (files.length === 0) {
      alert('Please choose PNG, JPG, WEBP or GIF images');
      return;
    }
    if (remaining === 0) {
      alert(`You can add up to ${max} extra photos`);
      return;
    }
    setBusy(true);
    try {
      const added = [];
      for (const file of files.slice(0, remaining)) {
        added.push(await compressImage(await readAsDataUrl(file), file.type));
      }
      onChange([...photos, ...added]);
      if (files.length > remaining) alert(`Only ${remaining} more photo(s) fit; the rest were skipped.`);
    } finally {
      setBusy(false);
    }
  };

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (index) => onChange(photos.filter((_, i) => i !== index));

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label className="block text-[11px] font-bold text-slate-300">{label}</label>
        <span className="text-[10px] text-slate-500">{photos.length}/{max}</span>
      </div>
      {hint && <p className="text-[10px] text-slate-500 -mt-1">{hint}</p>}

      <div
        className="flex flex-wrap gap-2"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
      >
        {photos.map((src, index) => (
          <div key={`${index}-${src.slice(-24)}`} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-700 bg-slate-950 group">
            <img src={src} alt={`Photo ${index + 1}`} className="w-full h-full object-cover" />
            <span className="absolute top-1 left-1 px-1.5 rounded bg-black/70 text-[9px] font-bold text-white">{index + 1}</span>
            <button
              type="button"
              onClick={() => remove(index)}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-rose-300 hover:text-white flex items-center justify-center"
              aria-label={`Remove photo ${index + 1}`}
            >
              <X className="w-3 h-3" />
            </button>
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="p-0.5 text-white disabled:opacity-30" aria-label="Move left">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === photos.length - 1} className="p-0.5 text-white disabled:opacity-30" aria-label="Move right">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}

        {remaining > 0 && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-700 hover:border-purple-400 text-slate-400 hover:text-white flex flex-col items-center justify-center gap-1 text-[10px] font-bold disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
            {busy ? 'Adding' : 'Add photos'}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        multiple
        className="hidden"
        onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
      />
    </div>
  );
};
