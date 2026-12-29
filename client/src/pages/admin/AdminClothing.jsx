import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Shirt } from 'lucide-react';
import API from '../../services/api';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { OptimizedImage } from '../../components/common/OptimizedImage';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

const CLOTH_TYPES = ['T-Shirt', 'Hoodie', 'Shirt', 'Pant', 'Jacket', 'Sweatshirt', 'Co-ord Set'];
const TOP_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Free Size'];
const PANT_SIZES = ['28', '30', '32', '34', '36', '38', '40', '42'];
const DEFAULT_TOP_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const DEFAULT_PANT_SIZES = ['28', '30', '32', '34', '36', '38'];
const buildModalColor = (c, nextSizes = [], fallbackQty = 10) => {
  const existingMap = new Map((c.sizeStocks || []).map((s) => [String(s.size).toLowerCase(), Math.max(0, Number(s.stock) || 0)]));
  const sizeStocks = nextSizes.map((sz) => ({
    size: sz,
    stock: existingMap.has(sz.toLowerCase()) ? existingMap.get(sz.toLowerCase()) : fallbackQty
  }));
  const stock = sizeStocks.length > 0
    ? sizeStocks.reduce((sum, s) => sum + s.stock, 0)
    : (c.stock !== undefined && c.stock !== null && c.stock !== '' ? Math.max(0, Number(c.stock) || 0) : fallbackQty);
  return { name: c.name, hex: c.hex || '#111111', image: c.image || '', stock, sizeStocks };
};

const syncModalSizePrices = (prev = [], nextSizes = [], fallbackPrice = 599) => {
  const map = new Map((prev || []).map((p) => [String(p.size).toLowerCase(), p]));
  return nextSizes.map((sz) => {
    const existing = map.get(String(sz).toLowerCase());
    return {
      size: sz,
      price: existing && Number(existing.price) > 0 ? existing.price : fallbackPrice,
      originalPrice: existing && existing.originalPrice ? existing.originalPrice : ''
    };
  });
};

const COLOR_PRESETS = [
  { name: 'Black', hex: '#111111' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Navy Blue', hex: '#1E3A8A' },
  { name: 'Grey', hex: '#6B7280' },
  { name: 'Blue Denim', hex: '#3B6FA0' },
  { name: 'Olive Green', hex: '#556B2F' },
  { name: 'Beige', hex: '#D6C7B2' },
  { name: 'Brown', hex: '#6F4E37' },
  { name: 'Maroon', hex: '#7F1D1D' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Baby Pink', hex: '#F472B6' }
];

export const AdminClothing = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const { addToast } = useToast();

  const [name, setName] = useState('');
  const [price, setPrice] = useState(599);
  const [originalPrice, setOriginalPrice] = useState(999);
  const [tag, setTag] = useState('T-Shirt');
  const [tagline, setTagline] = useState('Premium Everyday Wear');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [model3d, setModel3d] = useState('');
  const [stock, setStock] = useState(100);
  const [useSizes, setUseSizes] = useState(false);
  const [availableSizes, setAvailableSizes] = useState(DEFAULT_TOP_SIZES);
  const [sizePrices, setSizePrices] = useState(() => syncModalSizePrices([], DEFAULT_TOP_SIZES, 599));
  const [availableColors, setAvailableColors] = useState(() =>
    [
      { name: 'Black', hex: '#111111' },
      { name: 'White', hex: '#FFFFFF' },
      { name: 'Navy Blue', hex: '#1E3A8A' }
    ].map((c) => buildModalColor(c, DEFAULT_TOP_SIZES, 10))
  );
  const [customColorName, setCustomColorName] = useState('');
  const [customColorHex, setCustomColorHex] = useState('#111111');
  const [sizes, setSizes] = useState(() =>
    ['S', 'M', 'L', 'XL'].map((s, idx) => ({ name: s, stock: 25, isDefault: idx === 1 }))
  );

  const fetchClothing = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await API.get('/products', {
        params: { includeInactive: true, category: 'DD Clothing', page, limit: 12 }
      });
      setProducts(Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : []);
      setHasNext(Boolean(data?.hasNext));
    } catch (err) {
      setError(err.response?.data?.message || 'Clothing products could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClothing();
  }, [page]);

  const openForm = (prod = null) => {
    if (prod) {
      setEditingProduct(prod);
      setName(prod.name);
      setPrice(prod.price);
      setOriginalPrice(prod.originalPrice || prod.price + 200);
      setTag(prod.tag || 'T-Shirt');
      setTagline(prod.tagline || '');
      setDescription(prod.description);
      setImage(prod.image);
      setModel3d(prod.model3d || '');
      setStock(prod.stock || 100);
      const loadedSizes = Array.isArray(prod.availableSizes) ? prod.availableSizes : [];
      setAvailableSizes(loadedSizes);
      setSizePrices(syncModalSizePrices(prod.sizePrices || [], loadedSizes, prod.price || 599));
      setAvailableColors(
        Array.isArray(prod.availableColors)
          ? prod.availableColors.map((c) => buildModalColor(c, loadedSizes, c.stock ?? 0))
          : []
      );
      if (prod.productType === 'VARIANT' && Array.isArray(prod.variants) && prod.variants.length > 0) {
        setUseSizes(true);
        setSizes(
          prod.variants.map((v) => ({
            _id: v._id,
            name: v.name,
            stock: v.stock ?? 0,
            isDefault: Boolean(v.isDefault),
            image: v.image || ''
          }))
        );
      } else {
        setUseSizes(false);
      }
    } else {
      setEditingProduct(null);
      setName('');
      setPrice(599);
      setOriginalPrice(999);
      setTag('T-Shirt');
      setTagline('Premium Everyday Wear');
      setDescription('');
      setImage('');
      setStock(100);
      setUseSizes(false);
      setAvailableSizes(DEFAULT_TOP_SIZES);
      setSizePrices(syncModalSizePrices([], DEFAULT_TOP_SIZES, 599));
      setAvailableColors(
        [
          { name: 'Black', hex: '#111111' },
          { name: 'White', hex: '#FFFFFF' },
          { name: 'Navy Blue', hex: '#1E3A8A' }
        ].map((c) => buildModalColor(c, DEFAULT_TOP_SIZES, 10))
      );
      setSizes(['S', 'M', 'L', 'XL'].map((s, idx) => ({ name: s, stock: 25, isDefault: idx === 1 })));
    }
    setShowModal(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleModelUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.glb$/i.test(file.name)) {
      addToast('Please select a .glb file', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      addToast('GLB file must be 8 MB or smaller', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const base64Part = reader.result.split(',')[1] || '';
        setModel3d(`data:model/gltf-binary;base64,${base64Part}`);
        addToast(`3D Model "${file.name}" ready!`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!image) {
      addToast('Please upload or enter an image URL', 'error');
      return;
    }

    const payload = {
      productType: useSizes ? 'VARIANT' : 'SINGLE',
      name: name.trim(),
      categoryName: 'DD Clothing',
      price: Number(price),
      originalPrice: Number(originalPrice) || Number(price),
      tag: tag.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      fullDescription: description.trim(),
      image,
      model3d,
      ...(useSizes
        ? {
            variants: sizes
              .filter((s) => s.name.trim())
              .map((s, idx) => ({
                ...(s._id ? { _id: s._id } : {}),
                name: s.name.trim(),
                stock: Math.max(0, Number(s.stock) || 0),
                isDefault: Boolean(s.isDefault),
                sortOrder: idx,
                image: s.image || ''
              }))
          }
        : {
            stock: availableColors.length > 0
              ? availableColors.reduce((sum, c) => sum + (availableSizes.length > 0 ? (c.sizeStocks || []).reduce((acc, s) => acc + Math.max(0, Number(s.stock) || 0), 0) : Math.max(0, Number(c.stock) || 0)), 0)
              : Math.max(0, Number(stock) || 0),
            contents: [],
            availableSizes,
            sizePrices: availableSizes.map((sz) => {
              const found = sizePrices.find((p) => String(p.size).toLowerCase() === String(sz).toLowerCase());
              const szPrice = found && Number(found.price) > 0 ? Number(found.price) : Number(price);
              const szOrig = found && Number(found.originalPrice) > 0 ? Number(found.originalPrice) : null;
              return { size: sz, price: szPrice, ...(szOrig ? { originalPrice: szOrig } : {}) };
            }),
            availableColors: availableColors.map((c) => ({
              name: c.name,
              hex: c.hex,
              image: c.image || '',
              stock: availableSizes.length > 0
                ? (c.sizeStocks || []).reduce((sum, s) => sum + Math.max(0, Number(s.stock) || 0), 0)
                : Math.max(0, Number(c.stock) || 0),
              sizeStocks: availableSizes.length > 0
                ? (c.sizeStocks || []).map((s) => ({ size: s.size, stock: Math.max(0, Number(s.stock) || 0) }))
                : []
            }))
          })
    };

    try {
      if (editingProduct) {
        await API.put(`/products/${editingProduct._id}`, payload, { timeout: 120000 });
        addToast('Clothing product updated');
      } else {
        await API.post('/products', payload, { timeout: 120000 });
        addToast('New cloth added to DD Clothing!');
      }
      setShowModal(false);
      fetchClothing();
    } catch (err) {
      addToast(err.response?.data?.message || 'Save failed', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this clothing item?')) return;
    try {
      await API.delete(`/products/${id}`);
      addToast('Clothing product removed');
      fetchClothing();
    } catch {
      addToast('Delete failed', 'error');
    }
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[#0f0c1b] w-full max-w-full overflow-x-clip">
      <AdminSidebar />

      <main className="flex-1 w-full max-w-full min-w-0 p-4 sm:p-8 space-y-6 overflow-y-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-purple-500/20">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white font-display flex items-center gap-2">
              <Shirt className="w-6 h-6 text-pink-400" /> DD Clothing Catalog
            </h1>
            <p className="text-xs text-slate-400">Add and manage clothing items separately from Mystery Boxes.</p>
          </div>
          <button
            onClick={() => openForm()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold text-xs uppercase flex items-center gap-1.5 shadow-lg shadow-pink-500/20 shrink-0"
          >
            <Plus className="w-4 h-4" /> Add New Cloth
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-400 font-bold text-sm">Loading DD Clothing...</div>
        ) : error ? (
          <div className="text-center py-12 text-rose-300 text-sm" role="alert">{error}</div>
        ) : products.length === 0 ? (
          <div className="p-10 rounded-3xl bg-slate-900/70 border border-purple-500/20 text-center space-y-3 max-w-md mx-auto">
            <Shirt className="w-10 h-10 text-pink-400 mx-auto" />
            <h3 className="font-bold text-white text-base">No Clothing Items Yet</h3>
            <p className="text-xs text-slate-400">Click "Add New Cloth" to publish your first clothing product.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {products.map((prod) => (
              <div key={prod._id} className="glass-panel p-5 rounded-3xl border border-purple-500/20 flex flex-col justify-between space-y-4">
                <div>
                  <OptimizedImage src={prod.image} alt={prod.name} sizes="(max-width: 768px) 100vw, 33vw" className="w-full h-44 object-cover rounded-2xl mb-3" />
                  <div className="flex justify-between items-start gap-2 mb-1">
                    <h3 className="font-bold text-white text-base">{prod.name}</h3>
                    <span className="text-base font-black text-pink-400 font-display">₹{prod.price}</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{prod.description}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs">
                  <span className="text-slate-400 font-semibold">Stock: <strong className="text-white">{prod.stock}</strong></span>
                  <div className="flex gap-2">
                    <button onClick={() => openForm(prod)} className="p-2 rounded-xl bg-slate-900 text-purple-400 hover:bg-purple-500/20" title="Edit">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(prod._id)} className="p-2 rounded-xl bg-slate-900 text-rose-400 hover:bg-rose-500/20" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && products.length > 0 && (
          <div className="flex items-center justify-center gap-4">
            <button type="button" disabled={page === 1} onClick={() => setPage((c) => Math.max(1, c - 1))} className="px-4 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-sm font-bold text-white disabled:opacity-40">Previous</button>
            <span className="text-sm text-slate-400">Page {page}</span>
            <button type="button" disabled={!hasNext} onClick={() => setPage((c) => c + 1)} className="px-4 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-sm font-bold text-white disabled:opacity-40">Next</button>
          </div>
        )}

        <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingProduct ? `Edit Cloth: ${editingProduct.name}` : 'Add New Cloth Product'} maxWidth="max-w-2xl">
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-bold text-[#111111]">Cloth Type *</label>
              <div className="flex flex-wrap gap-1.5">
                {CLOTH_TYPES.map((clothType) => (
                  <button
                    key={clothType}
                    type="button"
                    onClick={() => {
                      setTag(clothType);
                      if (clothType === 'Pant' && !editingProduct) {
                        setAvailableSizes(DEFAULT_PANT_SIZES);
                        setAvailableColors((prev) => prev.map((c) => buildModalColor(c, DEFAULT_PANT_SIZES, 10)));
                      } else if (clothType !== 'Pant' && !editingProduct && availableSizes.every((s) => PANT_SIZES.includes(s))) {
                        setAvailableSizes(DEFAULT_TOP_SIZES);
                        setAvailableColors((prev) => prev.map((c) => buildModalColor(c, DEFAULT_TOP_SIZES, 10)));
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold border ${
                      tag === clothType
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-300'
                    }`}
                  >
                    {clothType}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1 font-bold text-[#111111]">Cloth Name *</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[#111111]">Custom Type / Tag</label>
                <input type="text" value={tag} onChange={(e) => setTag(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[#111111]">Price (₹) *</label>
                <input type="number" required value={price} onChange={(e) => setPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[#111111]">Original Price (₹)</label>
                <input type="number" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
              </div>
            </div>

            <div>
              <label className="block mb-1 font-bold text-[#111111]">Description *</label>
              <textarea rows="3" required value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-[#111111]">Main Photo (Upload file or paste URL) *</label>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="block text-xs text-neutral-600" />
              <input type="url" value={image.startsWith('data:') ? '' : image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
            </div>

            <div className="space-y-2 p-3 rounded-xl border border-amber-200 bg-amber-50/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold text-[#111111]">3D Boutique Rack / Pant Model (.GLB)</label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModel3d('/models/DD_Pant_Rack_Boutique.glb')}
                    className="px-2 py-1 rounded-lg bg-[#111111] text-white font-bold text-[10px]"
                  >
                    Use 3D Pant Rack
                  </button>
                  <button
                    type="button"
                    onClick={() => setModel3d('/models/DD_Lycra_Pant_Single.glb')}
                    className="px-2 py-1 rounded-lg bg-white border border-neutral-300 text-[#111111] font-bold text-[10px]"
                  >
                    Use Single 3D Pant
                  </button>
                  {model3d && (
                    <button
                      type="button"
                      onClick={() => setModel3d('')}
                      className="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold text-[10px]"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <input type="file" accept=".glb" onChange={handleModelUpload} className="block text-xs text-neutral-600" />
              {model3d && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  3D Model attached ({model3d.startsWith('data:') ? 'Uploaded GLB' : model3d})
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 font-bold text-[#111111]">
                  <input type="checkbox" checked={useSizes} onChange={(e) => setUseSizes(e.target.checked)} />
                  Advanced Per-Size Stock Mode (optional)
                </label>
              </div>
              {useSizes ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {sizes.map((s, idx) => (
                    <div key={idx} className="p-2 rounded-xl border border-neutral-200 space-y-1">
                      <input type="text" value={s.name} onChange={(e) => setSizes((prev) => prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))} className="w-full px-2 py-1 rounded border border-neutral-200 text-[#111111] font-bold" />
                      <input type="number" min="0" value={s.stock} onChange={(e) => setSizes((prev) => prev.map((item, i) => (i === idx ? { ...item, stock: e.target.value } : item)))} placeholder="Stock" className="w-full px-2 py-1 rounded border border-neutral-200 text-[#111111]" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3 p-3 rounded-xl border border-neutral-200 bg-neutral-50">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-[#111111]">Quick Sizes ({availableSizes.length})</span>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" onClick={() => {
                        const next = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
                        setAvailableSizes(next);
                        setSizePrices((prev) => syncModalSizePrices(prev, next, Number(price) || 599));
                        setAvailableColors((prev) => prev.map((c) => buildModalColor(c, next, 10)));
                      }} className="px-2 py-0.5 rounded bg-pink-100 text-pink-800 font-bold">Full Top (XS-XXL)</button>
                      <button type="button" onClick={() => {
                        const next = ['28', '30', '32', '34', '36', '38', '40'];
                        setAvailableSizes(next);
                        setSizePrices((prev) => syncModalSizePrices(prev, next, Number(price) || 599));
                        setAvailableColors((prev) => prev.map((c) => buildModalColor(c, next, 10)));
                      }} className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">Full Pant (28-40)</button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[...TOP_SIZES, ...PANT_SIZES].map((sz) => {
                      const active = availableSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            const next = availableSizes.includes(sz)
                              ? availableSizes.filter((x) => x !== sz)
                              : [...availableSizes, sz];
                            setAvailableSizes(next);
                            setSizePrices((prev) => syncModalSizePrices(prev, next, Number(price) || 599));
                            setAvailableColors((prev) => prev.map((c) => buildModalColor(c, next, 10)));
                          }}
                          className={`px-2 py-1 rounded-lg font-bold border ${active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-neutral-700 border-neutral-300'}`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>

                  {availableSizes.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-neutral-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#111111]">Price per Size (₹)</span>
                        <button
                          type="button"
                          onClick={() => setSizePrices(availableSizes.map((sz) => ({ size: sz, price: Number(price) || 599, originalPrice: '' })))}
                          className="px-2 py-0.5 rounded bg-neutral-200 text-[#111111] font-bold text-[10px]"
                        >
                          Copy Base (₹{price})
                        </button>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                        {availableSizes.map((sz) => {
                          const entry = sizePrices.find((p) => String(p.size).toLowerCase() === String(sz).toLowerCase());
                          return (
                            <div key={sz} className="p-1.5 rounded-lg bg-white border border-neutral-200">
                              <span className="block text-[10px] font-bold text-neutral-600">{sz}</span>
                              <input
                                type="number"
                                min="1"
                                value={entry ? entry.price : price}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSizePrices((prev) => {
                                    const synced = syncModalSizePrices(prev, availableSizes, Number(price) || 599);
                                    return synced.map((p) => (String(p.size).toLowerCase() === String(sz).toLowerCase() ? { ...p, price: val } : p));
                                  });
                                }}
                                className="w-full px-1.5 py-0.5 rounded border border-neutral-200 text-[#111111] font-bold"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                    <span className="font-bold text-[#111111]">Quick Colours ({availableColors.length})</span>
                    <button type="button" onClick={() => setAvailableColors(COLOR_PRESETS.map((c) => buildModalColor(c, availableSizes, 10)))} className="px-2 py-0.5 rounded bg-neutral-200 text-[#111111] font-bold">Select All</button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PRESETS.map((c) => {
                      const active = availableColors.some((x) => x.name.toLowerCase() === c.name.toLowerCase());
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setAvailableColors((prev) => active ? prev.filter((x) => x.name.toLowerCase() !== c.name.toLowerCase()) : [...prev, buildModalColor(c, availableSizes, 10)])}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold border ${active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-neutral-700 border-neutral-300'}`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full border border-neutral-400" style={{ backgroundColor: c.hex }} />
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 items-center">
                    <input type="color" value={customColorHex} onChange={(e) => setCustomColorHex(e.target.value)} className="w-8 h-8 rounded border border-neutral-300" />
                    <input type="text" value={customColorName} onChange={(e) => setCustomColorName(e.target.value)} placeholder="Custom colour name" className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 text-[#111111]" />
                    <button
                      type="button"
                      onClick={() => {
                        if (!customColorName.trim()) return;
                        setAvailableColors((prev) => [...prev, buildModalColor({ name: customColorName.trim(), hex: customColorHex }, availableSizes, 10)]);
                        setCustomColorName('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#111111] text-white font-bold"
                    >
                      + Add
                    </button>
                  </div>

                  {availableColors.length > 0 ? (
                    <div className="space-y-2.5 pt-2 border-t border-neutral-200">
                      <span className="block font-bold text-[#111111]">Stock &amp; Photo for Each Colour:</span>
                      {availableColors.map((col) => (
                        <div key={col.name} className="p-2.5 rounded-xl bg-white border border-neutral-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#111111]">
                              <span className="w-3 h-3 rounded-full border border-neutral-300" style={{ backgroundColor: col.hex }} />
                              {col.name}
                            </span>
                            <input
                              type="url"
                              value={(col.image || '').startsWith('data:') ? '' : (col.image || '')}
                              onChange={(e) => setAvailableColors((prev) => prev.map((x) => (x.name === col.name ? { ...x, image: e.target.value } : x)))}
                              placeholder="Optional colour photo URL"
                              className="flex-1 max-w-xs px-2 py-1 rounded border border-neutral-300 text-[#111111]"
                            />
                          </div>
                          {availableSizes.length > 0 ? (
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                              {availableSizes.map((sz) => {
                                const entry = (col.sizeStocks || []).find((s) => s.size === sz);
                                return (
                                  <div key={sz} className="flex items-center gap-1">
                                    <span className="font-bold text-neutral-600 w-8">{sz}:</span>
                                    <input
                                      type="number"
                                      min="0"
                                      value={entry?.stock ?? 0}
                                      onChange={(e) => {
                                        const qty = Math.max(0, parseInt(e.target.value, 10) || 0);
                                        setAvailableColors((prev) => prev.map((x) => {
                                          if (x.name !== col.name) return x;
                                          const sizeStocks = (x.sizeStocks || []).map((s) => (s.size === sz ? { ...s, stock: qty } : s));
                                          return { ...x, sizeStocks, stock: sizeStocks.reduce((acc, s) => acc + s.stock, 0) };
                                        }));
                                      }}
                                      className="w-full px-1.5 py-1 rounded border border-neutral-300 text-[#111111] font-bold"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <input
                              type="number"
                              min="0"
                              value={col.stock ?? 0}
                              onChange={(e) => {
                                const qty = Math.max(0, parseInt(e.target.value, 10) || 0);
                                setAvailableColors((prev) => prev.map((x) => (x.name === col.name ? { ...x, stock: qty } : x)));
                              }}
                              placeholder={`Stock for ${col.name}`}
                              className="w-full px-2 py-1 rounded border border-neutral-300 text-[#111111]"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <label className="block mb-1 font-bold text-[#111111]">Stock</label>
                      <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Stock" className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
                    </div>
                  )}
                </div>
              )}
            </div>

            <button type="submit" className="w-full py-3 rounded-xl bg-[#111111] text-white font-bold text-xs uppercase">
              Save Cloth Product
            </button>
          </form>
        </Modal>
      </main>
    </div>
  );
};
