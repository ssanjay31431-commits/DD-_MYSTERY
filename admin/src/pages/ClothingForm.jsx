import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Save, ArrowLeft, Shirt, Star, AlertTriangle, Layers, Package } from 'lucide-react';
import API from '../services/api';
import { AdminSidebar } from '../components/AdminSidebar';
import { useToast } from '../context/ToastContext';
import { ImageUploader } from '../components/ImageUploader';
import { MultiImageUploader } from '../components/MultiImageUploader';

const CLOTH_TYPES = ['T-Shirt', 'Hoodie', 'Shirt', 'Pant', 'Jacket', 'Sweatshirt', 'Co-ord Set'];
const TOP_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Free Size'];
const PANT_SIZES = ['26', '28', '30', '32', '34', '36', '38', '40', '42'];
const DEFAULT_TOP_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const DEFAULT_PANT_SIZES = ['28', '30', '32', '34', '36', '38'];
const COLOR_PRESETS = [
  { name: 'Black', hex: '#111111' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Navy Blue', hex: '#1E3A8A' },
  { name: 'Grey', hex: '#6B7280' },
  { name: 'Charcoal', hex: '#374151' },
  { name: 'Blue Denim', hex: '#3B6FA0' },
  { name: 'Olive Green', hex: '#556B2F' },
  { name: 'Beige', hex: '#D6C7B2' },
  { name: 'Khaki', hex: '#C3B091' },
  { name: 'Brown', hex: '#6F4E37' },
  { name: 'Maroon', hex: '#7F1D1D' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Baby Pink', hex: '#F472B6' }
];

let draftKey = 0;
const newSizeVariant = (overrides = {}) => ({
  key: `cloth-size-${(draftKey += 1)}`,
  _id: undefined,
  name: '',
  image: '',
  gallery: [],
  price: '',
  stock: 25,
  sku: '',
  isDefault: false,
  ...overrides
});

const inputClass = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs';

export const ClothingForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [loadingProduct, setLoadingProduct] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const [mode, setMode] = useState('SINGLE'); // 'SINGLE' (Easy Sizes & Colours) or 'VARIANT' (Advanced per-variant stock/photo)
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [tag, setTag] = useState('T-Shirt');
  const [tagline, setTagline] = useState('Premium Everyday Streetwear');
  const [price, setPrice] = useState(599);
  const [originalPrice, setOriginalPrice] = useState(999);
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [galleryImages, setGalleryImages] = useState([]);
  const [status, setStatus] = useState('ACTIVE');
  const [stock, setStock] = useState(100);
  const [sku, setSku] = useState('');
  const [weight, setWeight] = useState('350g');
  const [deliveryCharge, setDeliveryCharge] = useState(0);

  const [availableSizes, setAvailableSizes] = useState(DEFAULT_TOP_SIZES);
  const [availableColors, setAvailableColors] = useState([
    { name: 'Black', hex: '#111111' },
    { name: 'White', hex: '#FFFFFF' },
    { name: 'Navy Blue', hex: '#1E3A8A' }
  ]);
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [customColorName, setCustomColorName] = useState('');
  const [customColorHex, setCustomColorHex] = useState('#111111');

  const [variants, setVariants] = useState(() =>
    ['S', 'M', 'L', 'XL'].map((size, idx) => newSizeVariant({ name: size, isDefault: idx === 1 }))
  );

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    setLoadingProduct(true);
    API.get(`/products/${id}`)
      .then(({ data }) => {
        if (!active) return;
        setName(data.name || '');
        setSlug(data.slug || '');
        setTag(data.tag || 'T-Shirt');
        setTagline(data.tagline || '');
        setPrice(data.price ?? 599);
        setOriginalPrice(data.originalPrice ?? '');
        setDescription(data.description || '');
        setImage(data.image || '');
        setGalleryImages(Array.isArray(data.galleryImages) ? data.galleryImages : []);
        setStatus(data.status || 'ACTIVE');
        setStock(data.stock ?? 100);
        setSku(data.sku || '');
        setWeight(data.weight || '350g');
        setDeliveryCharge(data.deliveryCharge ?? 0);
        setAvailableSizes(Array.isArray(data.availableSizes) ? data.availableSizes : []);
        setAvailableColors(Array.isArray(data.availableColors) ? data.availableColors : []);

        if (data.productType === 'VARIANT' && Array.isArray(data.variants) && data.variants.length > 0) {
          setMode('VARIANT');
          setVariants(
            data.variants.map((variant) =>
              newSizeVariant({
                key: String(variant._id),
                _id: variant._id,
                name: variant.name || '',
                image: variant.image || '',
                gallery: Array.isArray(variant.gallery) ? variant.gallery : [],
                price: variant.price ?? '',
                stock: variant.stock ?? 0,
                sku: variant.sku || '',
                isDefault: Boolean(variant.isDefault)
              })
            )
          );
        } else {
          setMode('SINGLE');
        }
      })
      .catch(() => active && addToast('Failed to load clothing details', 'error'))
      .finally(() => active && setLoadingProduct(false));

    return () => { active = false; };
  }, [id, isEdit]);

  const totals = useMemo(() => ({
    stock: variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0),
    soldOut: variants.filter((v) => Number(v.stock) <= 0).length
  }), [variants]);

  const toggleEasySize = (size) => {
    setAvailableSizes((prev) =>
      prev.includes(size) ? prev.filter((item) => item !== size) : [...prev, size]
    );
  };

  const addCustomEasySize = () => {
    const cleaned = customSizeInput.trim();
    if (!cleaned) return;
    if (!availableSizes.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setAvailableSizes((prev) => [...prev, cleaned]);
    }
    setCustomSizeInput('');
  };

  const toggleEasyColor = (preset) => {
    setAvailableColors((prev) =>
      prev.some((c) => c.name.toLowerCase() === preset.name.toLowerCase())
        ? prev.filter((c) => c.name.toLowerCase() !== preset.name.toLowerCase())
        : [...prev, preset]
    );
  };

  const addCustomEasyColor = () => {
    const cleaned = customColorName.trim();
    if (!cleaned) return;
    if (!availableColors.some((c) => c.name.toLowerCase() === cleaned.toLowerCase())) {
      setAvailableColors((prev) => [...prev, { name: cleaned, hex: customColorHex || '#111111' }]);
    }
    setCustomColorName('');
  };

  const handleSelectClothType = (clothType) => {
    setTag(clothType);
    if (clothType === 'Pant' && !isEdit) {
      setAvailableSizes(DEFAULT_PANT_SIZES);
      setAvailableColors([
        { name: 'Black', hex: '#111111' },
        { name: 'Blue Denim', hex: '#3B6FA0' },
        { name: 'Navy Blue', hex: '#1E3A8A' },
        { name: 'Olive Green', hex: '#556B2F' }
      ]);
    } else if (clothType !== 'Pant' && !isEdit && availableSizes.every((s) => PANT_SIZES.includes(s))) {
      setAvailableSizes(DEFAULT_TOP_SIZES);
    }
  };

  const updateVariant = (key, field, value) => {
    setVariants((list) => list.map((v) => (v.key === key ? { ...v, [field]: value } : v)));
  };

  const setDefault = (key) => {
    setVariants((list) => list.map((v) => ({ ...v, isDefault: v.key === key })));
  };

  const addSizeOption = (presetName = '') => {
    setVariants((list) => [...list, newSizeVariant({ name: presetName, isDefault: list.length === 0 })]);
  };

  const removeVariant = (key) => {
    setVariants((list) => {
      const remaining = list.filter((v) => v.key !== key);
      if (remaining.length > 0 && !remaining.some((v) => v.isDefault)) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
  };

  const validate = () => {
    if (!name.trim()) return 'Please enter a cloth product name';
    if (!(Number(price) > 0)) return 'Please enter a price greater than 0';
    if (!description.trim()) return 'Please enter a product description';
    if (!image) return 'Please upload a main cloth photo';

    if (mode === 'VARIANT') {
      if (variants.length === 0) return 'Add at least one size / option';
      const seen = new Set();
      for (const [idx, variant] of variants.entries()) {
        const label = variant.name.trim() || `Option #${idx + 1}`;
        if (!variant.name.trim()) return `Size / Option #${idx + 1} needs a name (e.g. M, L, XL)`;
        const key = variant.name.trim().toLowerCase();
        if (seen.has(key)) return `Size / Option "${variant.name.trim()}" is duplicated`;
        seen.add(key);
        const s = Number(variant.stock);
        if (!Number.isInteger(s) || s < 0) return `Stock for ${label} must be 0 or more`;
        if (variant.price !== '' && !(Number(variant.price) > 0)) return `Price for ${label} must be greater than 0 or left blank`;
      }
    }
    return null;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      addToast(problem, 'error');
      return;
    }

    setSaving(true);
    const resolvedSlug = slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

    const payload = {
      productType: mode,
      name: name.trim(),
      slug: resolvedSlug,
      categoryName: 'DD Clothing',
      tag: tag.trim(),
      tagline: tagline.trim(),
      price: Number(price),
      originalPrice: Number(originalPrice) > 0 ? Number(originalPrice) : Number(price),
      description: description.trim(),
      fullDescription: description.trim(),
      image,
      galleryImages,
      status,
      weight: weight.trim() || '350g',
      deliveryCharge: Number(deliveryCharge) || 0,
      ...(mode === 'VARIANT'
        ? {
            variants: variants.map((v) => ({
              ...(v._id ? { _id: v._id } : {}),
              name: v.name.trim(),
              image: v.image || '',
              gallery: v.gallery || [],
              price: v.price === '' ? null : Number(v.price),
              stock: Number(v.stock),
              sku: v.sku.trim(),
              isDefault: v.isDefault
            }))
          }
        : {
            stock: Number(stock) || 0,
            sku: sku.trim(),
            contents: [],
            availableSizes,
            availableColors
          })
    };

    const saveConfig = { timeout: 120000 };
    try {
      if (isEdit) {
        await API.put(`/products/${id}`, payload, saveConfig);
        addToast('Clothing product updated!');
      } else {
        await API.post('/products', payload, saveConfig);
        addToast('New cloth added to DD Clothing!');
      }
      navigate('/admin/clothing');
    } catch (err) {
      const statusCode = err.response?.status;
      let message = err.response?.data?.message || 'Failed to save clothing product';
      if (err.code === 'ECONNABORTED') message = 'Saving took too long. Try smaller photos and try again.';
      else if (statusCode === 413) message = 'Images are too large. Use smaller photos and try again.';
      else if (statusCode === 401) message = 'Admin session expired. Please log in again.';
      addToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loadingProduct) {
    return (
      <div className="min-h-screen bg-[#0c0a17] flex items-center justify-center text-sm font-bold text-slate-300">
        Loading clothing item...
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[#0c0a17] w-full max-w-full overflow-x-clip">
      <AdminSidebar />

      <main className="flex-1 w-full max-w-full min-w-0 p-4 sm:p-8 space-y-6 overflow-y-auto">
        <div className="flex items-center gap-3 pb-4 border-b border-purple-500/20">
          <Link
            to="/admin/clothing"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            aria-label="Back to DD Clothing"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-white font-display flex items-center gap-2">
              <Shirt className="w-6 h-6 text-pink-400" />
              {isEdit ? `Edit Cloth: ${name}` : 'Add New Cloth Product'}
            </h1>
            <p className="text-xs text-slate-400">
              Saved under <strong className="text-pink-300">DD Clothing</strong> and published directly to the DD Clothing tab.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* 1. Cloth Details */}
          <section className="glass-panel p-6 rounded-3xl border border-purple-500/20 space-y-4">
            <h3 className="text-base font-bold text-white font-display border-b border-slate-800 pb-2">
              1. Clothing Product Details
            </h3>

            {/* Quick Cloth Type selector */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-300 text-xs">Cloth Type / Category Tag</label>
              <div className="flex flex-wrap gap-2">
                {CLOTH_TYPES.map((clothType) => (
                  <button
                    key={clothType}
                    type="button"
                    onClick={() => handleSelectClothType(clothType)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      tag === clothType
                        ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {clothType}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="cloth-name">Cloth Name *</label>
                <input
                  id="cloth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. DD Oversized Heavyweight Tee"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="cloth-tag">Custom Type / Badge</label>
                <input
                  id="cloth-tag"
                  type="text"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="e.g. T-Shirt, Hoodie"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="cloth-price">Selling Price (₹) *</label>
                <input
                  id="cloth-price"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={`${inputClass} font-bold`}
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="cloth-mrp">Original M.R.P. (₹, optional)</label>
                <input
                  id="cloth-mrp"
                  type="number"
                  min="0"
                  step="1"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="cloth-tagline">Fabric / Style Subtitle</label>
                <input
                  id="cloth-tagline"
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. 240 GSM 100% Cotton Oversized Fit"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="cloth-status">Status</label>
                <select id="cloth-status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} font-bold`}>
                  <option value="ACTIVE">ACTIVE (Visible on DD Clothing)</option>
                  <option value="INACTIVE">INACTIVE (Hidden)</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="OUT_OF_STOCK">OUT OF STOCK</option>
                </select>
              </div>
            </div>

            <ImageUploader label="Main Cloth Photo (Upload or URL) *" value={image} onChange={setImage} />

            <MultiImageUploader
              label="Extra Cloth Photos (Front, Back, Model, Fabric Close-up)"
              hint="Customers can swipe through these photos on the product page."
              value={galleryImages}
              onChange={setGalleryImages}
            />

            <div>
              <label className="block mb-1 font-bold text-slate-300 text-xs" htmlFor="cloth-desc">Description &amp; Fabric Care *</label>
              <textarea
                id="cloth-desc"
                rows="3"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe fabric quality, fit, wash care, and sizing details..."
                className={inputClass}
              />
            </div>
          </section>

          {/* 2. Sizes, Colours & Stock */}
          <section className="glass-panel p-6 rounded-3xl border border-amber-500/20 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white font-display">2. Sizes, Colours &amp; Stock (1-Click Setup)</h3>
                <p className="text-xs text-slate-400">
                  {mode === 'SINGLE'
                    ? `${availableSizes.length} size(s) & ${availableColors.length} colour(s) selected · Stock: ${stock}`
                    : `${variants.length} custom variant(s) configured · Total stock: ${totals.stock}${totals.soldOut > 0 ? ` · ${totals.soldOut} sold out` : ''}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('SINGLE')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                    mode === 'SINGLE'
                      ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" /> Quick Sizes &amp; Colours (Easy)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('VARIANT')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                    mode === 'VARIANT'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" /> Advanced Variants (Per-Option Photo)
                </button>
              </div>
            </div>

            {mode === 'SINGLE' ? (
              <div className="space-y-6 text-xs">
                {/* Quick Sizes */}
                <div className="space-y-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-bold text-white text-xs">
                      Select Available Sizes ({availableSizes.length} selected)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAvailableSizes(['XS', 'S', 'M', 'L', 'XL', 'XXL'])}
                        className="px-2.5 py-1 rounded-lg bg-pink-500/15 border border-pink-400/40 text-pink-200 font-bold text-[11px] hover:bg-pink-500/25"
                      >
                        Full Top Sizes (XS–XXL)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvailableSizes(['28', '30', '32', '34', '36', '38', '40'])}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold text-[11px] hover:bg-amber-500/25"
                      >
                        Full Pant Sizes (28–40)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvailableSizes([])}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold text-[11px] hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-slate-400">T-Shirt / Hoodie / Shirt Sizes:</p>
                    <div className="flex flex-wrap gap-2">
                      {TOP_SIZES.map((sz) => {
                        const active = availableSizes.includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => toggleEasySize(sz)}
                            className={`px-3 py-1.5 rounded-xl font-bold border transition-colors ${
                              active
                                ? 'bg-pink-500 border-pink-400 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold text-slate-400">Pant / Waist Sizes:</p>
                    <div className="flex flex-wrap gap-2">
                      {PANT_SIZES.map((sz) => {
                        const active = availableSizes.includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => toggleEasySize(sz)}
                            className={`px-3 py-1.5 rounded-xl font-bold border transition-colors ${
                              active
                                ? 'bg-amber-500 border-amber-400 text-slate-950'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1 max-w-sm">
                    <input
                      type="text"
                      value={customSizeInput}
                      onChange={(e) => setCustomSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomEasySize();
                        }
                      }}
                      placeholder="Add custom size (e.g. 44 or S-Tall)"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={addCustomEasySize}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold shrink-0"
                    >
                      + Add
                    </button>
                  </div>

                  {availableSizes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {availableSizes.map((sz) => (
                        <span key={sz} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-pink-500/30 text-pink-200 font-bold text-[11px]">
                          {sz}
                          <button type="button" onClick={() => toggleEasySize(sz)} className="text-slate-400 hover:text-white ml-0.5">×</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Colours */}
                <div className="space-y-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-bold text-white text-xs">
                      Select Available Colours ({availableColors.length} selected)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAvailableColors([
                            { name: 'Black', hex: '#111111' },
                            { name: 'White', hex: '#FFFFFF' },
                            { name: 'Navy Blue', hex: '#1E3A8A' },
                            { name: 'Grey', hex: '#6B7280' },
                            { name: 'Olive Green', hex: '#556B2F' },
                            { name: 'Beige', hex: '#D6C7B2' }
                          ])
                        }
                        className="px-2.5 py-1 rounded-lg bg-pink-500/15 border border-pink-400/40 text-pink-200 font-bold text-[11px] hover:bg-pink-500/25"
                      >
                        Popular Colours
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvailableColors(COLOR_PRESETS)}
                        className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-400/40 text-purple-200 font-bold text-[11px] hover:bg-purple-500/25"
                      >
                        All Colours
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvailableColors([])}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold text-[11px] hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((preset) => {
                      const active = availableColors.some((c) => c.name.toLowerCase() === preset.name.toLowerCase());
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => toggleEasyColor(preset)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold border transition-colors ${
                            active
                              ? 'bg-pink-500/20 border-pink-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: preset.hex }}
                          />
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 max-w-md">
                    <input
                      type="color"
                      value={customColorHex}
                      onChange={(e) => setCustomColorHex(e.target.value)}
                      className="w-10 h-9 rounded-xl bg-slate-900 border border-slate-800 p-1 cursor-pointer shrink-0"
                      title="Pick colour shade"
                    />
                    <input
                      type="text"
                      value={customColorName}
                      onChange={(e) => setCustomColorName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomEasyColor();
                        }
                      }}
                      placeholder="Custom colour name (e.g. Lavender)"
                      className={`${inputClass} flex-1 min-w-[160px]`}
                    />
                    <button
                      type="button"
                      onClick={addCustomEasyColor}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold shrink-0"
                    >
                      + Add Colour
                    </button>
                  </div>

                  {availableColors.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {availableColors.map((color) => (
                        <span
                          key={color.name}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-pink-500/30 text-white font-bold text-[11px]"
                        >
                          <span className="w-2.5 h-2.5 rounded-full border border-white/30" style={{ backgroundColor: color.hex }} />
                          {color.name}
                          <button type="button" onClick={() => toggleEasyColor(color)} className="text-slate-400 hover:text-white ml-0.5">×</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Stock, SKU, Weight */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block mb-1 font-bold text-slate-300">Available Stock</label>
                    <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block mb-1 font-bold text-slate-300">SKU (optional)</label>
                    <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="DD-CLOTH-001" className={inputClass} />
                  </div>
                  <div>
                    <label className="block mb-1 font-bold text-slate-300">Weight</label>
                    <input type="text" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputClass} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', '38'].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => addSizeOption(sz)}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-300 hover:border-amber-400 hover:text-white"
                      >
                        + {sz}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => addSizeOption('')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 hover:bg-amber-500/30 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Add Custom Size / Color
                  </button>
                </div>

                <div className="space-y-3">
                  {variants.map((variant, index) => {
                    const isSoldOut = Number(variant.stock) <= 0;
                    return (
                      <div key={variant.key} className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-amber-300">#{index + 1}</span>
                            {isSoldOut && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Sold out
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDefault(variant.key)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border ${
                                variant.isDefault
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${variant.isDefault ? 'fill-amber-300 text-amber-300' : ''}`} />
                              {variant.isDefault ? 'Default' : 'Set default'}
                            </button>

                            {variants.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeVariant(variant.key)}
                                className="p-1.5 rounded-lg bg-slate-950 text-rose-400 hover:bg-rose-500/20"
                                aria-label={`Remove option ${index + 1}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          <div>
                            <label className="block mb-1 text-[11px] font-bold text-slate-300">Size / Color Name *</label>
                            <input
                              type="text"
                              required
                              maxLength={60}
                              value={variant.name}
                              onChange={(e) => updateVariant(variant.key, 'name', e.target.value)}
                              placeholder="e.g. M or Black - L"
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className="block mb-1 text-[11px] font-bold text-slate-300">Stock *</label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              required
                              value={variant.stock}
                              onChange={(e) => updateVariant(variant.key, 'stock', e.target.value)}
                              className={`${inputClass} font-bold`}
                            />
                          </div>
                          <div>
                            <label className="block mb-1 text-[11px] font-bold text-slate-300">Price (₹, optional)</label>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={variant.price}
                              onChange={(e) => updateVariant(variant.key, 'price', e.target.value)}
                              placeholder={price ? `Default: ₹${price}` : 'Uses base price'}
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className="block mb-1 text-[11px] font-bold text-slate-300">SKU (optional)</label>
                            <input
                              type="text"
                              maxLength={64}
                              value={variant.sku}
                              onChange={(e) => updateVariant(variant.key, 'sku', e.target.value)}
                              placeholder="e.g. DD-TEE-M"
                              className={`${inputClass} font-mono`}
                            />
                          </div>
                        </div>

                        <ImageUploader
                          label="Option-specific Photo (optional — uses Main Cloth Photo if left empty)"
                          value={variant.image}
                          onChange={(value) => updateVariant(variant.key, 'image', value)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <div className="flex justify-end gap-3 pt-2">
            <Link to="/admin/clothing" className="px-6 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white font-bold text-xs uppercase">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-8 py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-pink-500/25 flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving Cloth...' : isEdit ? 'Update Cloth Product' : 'Publish Cloth Product'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
