import React, { useRef, useState } from 'react';
import { Box, Upload, X, Link as LinkIcon, Sparkles } from 'lucide-react';
import { useToast } from '../context/ToastContext';

const MAX_GLB_BYTES = 8 * 1024 * 1024; // keeps base64 safely within MongoDB 16MB document cap

export const Model3dUploader = ({ label = '3D Boutique Rack / Product Model (.GLB)', value, onChange }) => {
  const fileRef = useRef(null);
  const { addToast } = useToast();
  const [urlInput, setUrlInput] = useState('');
  const [showUrlMode, setShowUrlMode] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    if (!/\.glb$/i.test(file.name)) {
      addToast('Please choose a valid .glb 3D file', 'error');
      return;
    }
    if (file.size > MAX_GLB_BYTES) {
      addToast('GLB file must be 8 MB or smaller', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const base64Part = reader.result.split(',')[1] || '';
        const normalized = `data:model/gltf-binary;base64,${base64Part}`;
        onChange(normalized);
        addToast(`Loaded 3D model "${file.name}" (${(file.size / 1024).toFixed(0)} KB)!`);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyUrl = () => {
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    onChange(cleaned);
    setUrlInput('');
    setShowUrlMode(false);
    addToast('3D GLB URL attached');
  };

  const isAttached = Boolean(value);
  const summaryLabel = !value
    ? ''
    : value.startsWith('data:')
      ? `Uploaded Local .GLB File (${Math.round((value.length * 3) / 4 / 1024)} KB)`
      : value.includes('DD_Pant_Rack_Boutique')
        ? 'Built-in 3D Boutique Pant Rack (7 Colours + HDRI)'
        : value.includes('DD_Lycra_Pant_Single')
          ? 'Built-in 3D Single Hero Pant (.GLB)'
          : value;

  return (
    <div className="space-y-3 p-4 rounded-2xl bg-slate-900/60 border border-purple-500/25 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-bold text-white flex items-center gap-1.5">
          <Box className="w-4 h-4 text-pink-400" />
          {label}
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              onChange('/models/DD_Pant_Rack_Boutique.glb');
              addToast('3D Boutique Pant Rack attached!');
            }}
            className="px-2.5 py-1 rounded-lg bg-pink-500/20 border border-pink-400/40 text-pink-200 font-bold text-[11px] hover:bg-pink-500/30 inline-flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" /> Use 3D Pant Rack
          </button>
          <button
            type="button"
            onClick={() => {
              onChange('/models/DD_Lycra_Pant_Single.glb');
              addToast('Single 3D Pant attached!');
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold text-[11px] hover:bg-amber-500/30"
          >
            Use Single 3D Pant
          </button>
        </div>
      </div>

      {isAttached ? (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-emerald-500/40">
          <div className="min-w-0">
            <span className="text-emerald-400 font-bold block">✓ 3D Model Ready (Customer 360° View Enabled)</span>
            <span className="text-slate-400 text-[11px] truncate block">{summaryLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px]"
            >
              Replace .GLB
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
              title="Remove 3D model"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-slate-700 hover:border-pink-400/60 bg-slate-950/60 p-5 text-center space-y-1.5 transition-colors"
        >
          <Upload className="w-6 h-6 text-pink-400 mx-auto" />
          <p className="font-bold text-slate-200">Click or Drag &amp; Drop `.GLB` file (e.g. from D:\3D MODEL GLB\DD MYSTER 3D GLB FILE)</p>
          <p className="text-[11px] text-slate-400">Up to 8 MB · Or click "Use 3D Pant Rack" above for instant 3D setup</p>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept=".glb,model/gltf-binary"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {showUrlMode ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://... or /models/DD_Pant_Rack_Boutique.glb"
            className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
          />
          <button type="button" onClick={applyUrl} className="px-3 py-2 rounded-xl bg-pink-600 text-white font-bold">
            Attach
          </button>
          <button type="button" onClick={() => setShowUrlMode(false)} className="px-2.5 py-2 rounded-xl bg-slate-800 text-slate-300">
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowUrlMode(true)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:underline"
        >
          <LinkIcon className="w-3 h-3" /> Or paste .glb URL instead
        </button>
      )}
    </div>
  );
};
