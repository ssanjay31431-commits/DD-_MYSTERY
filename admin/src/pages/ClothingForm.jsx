import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Save, ArrowLeft, Shirt, Star, AlertTriangle, Layers, Package } from 'lucide-react';
import API from '../services/api';
import { AdminSidebar } from '../components/AdminSidebar';
import { useToast } from '../context/ToastContext';
import { ImageUploader } from '../components/ImageUploader';
import { MultiImageUploader } from '../components/MultiImageUploader';
import { Model3dUploader } from '../components/Model3dUploader';

const CLOTH_TYPES = ['T-Shirt', 'Hoodie', 'Shirt', 'Pant', 'Jacket', 'Sweatshirt', 'Co-ord Set'];
const TOP_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Free Size'];
const PANT_SIZES = ['26', '28', '30', '32', '34', '36', '38', '40', '42'];
const DEFAULT_TOP_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const DEFAULT_PANT_SIZES = ['28', '30', '32', '34', '36', '38'];
const buildColorEntry = (preset, sizes = [], defaultQty = 10) => {
  const existingMap = new Map(
    (preset.sizeStocks || []).map((entry) => [String(entry.size).toLowerCase(), Math.max(0, Number(entry.stock) || 0)])
  );
  const sizeStocks = sizes.map((sz) => ({
    size: sz,
    stock: existingMap.has(sz.toLowerCase()) ? existingMap.get(sz.toLowerCase()) : defaultQty
  }));
  const stock = sizeStocks.length > 0
    ? sizeStocks.reduce((sum, s) => sum + s.stock, 0)
    : (preset.stock !== undefined && preset.stock !== null && preset.stock !== '' ? Math.max(0, Number(preset.stock) || 0) : defaultQty);
  return {
    name: preset.name,
    hex: preset.hex || '#111111',
    image: preset.image || '',
    stock,
    sizeStocks
  };
};

const syncColorsWithSizes = (colors, nextSizes) =>
  colors.map((c) => buildColorEntry(c, nextSizes, 10));

const syncSizePrices = (prevPrices = [], nextSizes = [], fallbackPrice = 599) => {
  const existingMap = new Map(
    prevPrices.map((p) => [String(p.size).toLowerCase(), p])
  );
  return nextSizes.map((sz) => {
    const existing = existingMap.get(String(sz).toLowerCase());
    const resolvedPrice = existing && Number(existing.price) > 0 ? existing.price : fallbackPrice;
    return {
      size: sz,
      price: resolvedPrice,
      originalPrice: existing && existing.originalPrice ? existing.originalPrice : ''
    };
  });
};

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
  const [model3d, setModel3d] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [stock, setStock] = useState(100);
  const [sku, setSku] = useState('');
  const [weight, setWeight] = useState('350g');
  const [deliveryCharge, setDeliveryCharge] = useState(0);

  const [availableSizes, setAvailableSizes] = useState(DEFAULT_TOP_SIZES);
  const [sizePrices, setSizePrices] = useState(() => syncSizePrices([], DEFAULT_TOP_SIZES, 599));
  const [bulkSizePrice, setBulkSizePrice] = useState('');
  const [availableColors, setAvailableColors] = useState(() =>
    [
      { name: 'Black', hex: '#111111' },
      { name: 'White', hex: '#FFFFFF' },
      { name: 'Navy Blue', hex: '#1E3A8A' }
    ].map((c) => buildColorEntry(c, DEFAULT_TOP_SIZES, 10))
  );
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [customColorName, setCustomColorName] = useState('');
  const [customColorHex, setCustomColorHex] = useState('#111111');
  const [bulkFillValues, setBulkFillValues] = useState({});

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
        setModel3d(data.model3d || '');
        setStatus(data.status || 'ACTIVE');
        setStock(data.stock ?? 100);
        setSku(data.sku || '');
        setWeight(data.weight || '350g');
        setDeliveryCharge(data.deliveryCharge ?? 0);
        const loadedSizes = Array.isArray(data.availableSizes) ? data.availableSizes : [];
        const loadedSizePrices = Array.isArray(data.sizePrices) ? data.sizePrices : [];
        const loadedColors = Array.isArray(data.availableColors)
          ? data.availableColors.map((c) => buildColorEntry(c, loadedSizes, c.stock ?? 0))
          : [];
        setAvailableSizes(loadedSizes);
        setSizePrices(syncSizePrices(loadedSizePrices, loadedSizes, data.price ?? 599));
        setAvailableColors(loadedColors);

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

  const easyTotalStock = useMemo(() => {
    if (availableColors.length === 0) return Math.max(0, Number(stock) || 0);
    return availableColors.reduce((sum, c) => {
      if (availableSizes.length > 0 && Array.isArray(c.sizeStocks) && c.sizeStocks.length > 0) {
        return sum + c.sizeStocks.reduce((acc, s) => acc + Math.max(0, Number(s.stock) || 0), 0);
      }
      return sum + Math.max(0, Number(c.stock) || 0);
    }, 0);
  }, [availableColors, availableSizes, stock]);

  const applySizes = (nextSizes) => {
    setAvailableSizes(nextSizes);
    setSizePrices((prev) => syncSizePrices(prev, nextSizes, Number(price) || 599));
    setAvailableColors((prev) => syncColorsWithSizes(prev, nextSizes));
  };

  const updateSingleSizePrice = (sz, field, val) => {
    setSizePrices((prev) => {
      const exists = prev.some((p) => String(p.size).toLowerCase() === String(sz).toLowerCase());
      const list = exists ? prev : syncSizePrices(prev, availableSizes, Number(price) || 599);
      return list.map((p) =>
        String(p.size).toLowerCase() === String(sz).toLowerCase() ? { ...p, [field]: val } : p
      );
    });
  };

  const applyAllSizesPrice = (targetPrice) => {
    const num = Number(targetPrice);
    if (!Number.isFinite(num) || num <= 0) return;
    setSizePrices((prev) => syncSizePrices(prev, availableSizes, num).map((p) => ({ ...p, price: num })));
  };

  const toggleEasySize = (size) => {
    const next = availableSizes.includes(size)
      ? availableSizes.filter((item) => item !== size)
      : [...availableSizes, size];
    applySizes(next);
  };

  const addCustomEasySize = () => {
    const cleaned = customSizeInput.trim();
    if (!cleaned) return;
    if (!availableSizes.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      applySizes([...availableSizes, cleaned]);
    }
    setCustomSizeInput('');
  };

  const toggleEasyColor = (preset) => {
    setAvailableColors((prev) =>
      prev.some((c) => c.name.toLowerCase() === preset.name.toLowerCase())
        ? prev.filter((c) => c.name.toLowerCase() !== preset.name.toLowerCase())
        : [...prev, buildColorEntry(preset, availableSizes, 10)]
    );
  };

  const addCustomEasyColor = () => {
    const cleaned = customColorName.trim();
    if (!cleaned) return;
    if (!availableColors.some((c) => c.name.toLowerCase() === cleaned.toLowerCase())) {
      setAvailableColors((prev) => [
        ...prev,
        buildColorEntry({ name: cleaned, hex: customColorHex || '#111111' }, availableSizes, 10)
      ]);
    }
    setCustomColorName('');
  };

  const updateColorImage = (colorName, newImage) => {
    setAvailableColors((prev) =>
      prev.map((c) => (c.name === colorName ? { ...c, image: newImage } : c))
    );
  };

  const updateColorSingleStock = (colorName, val) => {
    const qty = Math.max(0, parseInt(val, 10) || 0);
    setAvailableColors((prev) =>
      prev.map((c) => (c.name === colorName ? { ...c, stock: qty } : c))
    );
  };

  const updateColorSizeStock = (colorName, sizeName, val) => {
    const qty = Math.max(0, parseInt(val, 10) || 0);
    setAvailableColors((prev) =>
      prev.map((c) => {
        if (c.name !== colorName) return c;
        const sizeStocks = (c.sizeStocks || []).map((s) =>
          s.size === sizeName ? { ...s, stock: qty } : s
        );
        const total = sizeStocks.reduce((sum, s) => sum + s.stock, 0);
        return { ...c, sizeStocks, stock: total };
      })
    );
  };

  const applyBulkStockToColor = (colorName) => {
    const qty = Math.max(0, parseInt(bulkFillValues[colorName] ?? '10', 10) || 0);
    setAvailableColors((prev) =>
      prev.map((c) => {
        if (c.name !== colorName) return c;
        const sizeStocks = availableSizes.map((sz) => ({ size: sz, stock: qty }));
        const total = sizeStocks.length > 0 ? sizeStocks.reduce((sum, s) => sum + s.stock, 0) : qty;
        return { ...c, sizeStocks, stock: total };
      })
    );
  };

  const handleSelectClothType = (clothType) => {
    setTag(clothType);
    if (clothType === 'Pant' && !isEdit) {
      setAvailableSizes(DEFAULT_PANT_SIZES);
      setSizePrices((prev) => syncSizePrices(prev, DEFAULT_PANT_SIZES, Number(price) || 599));
      setAvailableColors(
        [
          { name: 'Black', hex: '#111111' },
          { name: 'Blue Denim', hex: '#3B6FA0' },
          { name: 'Navy Blue', hex: '#1E3A8A' },
          { name: 'Olive Green', hex: '#556B2F' }
        ].map((c) => buildColorEntry(c, DEFAULT_PANT_SIZES, 10))
      );
      if (!model3d) {
        setModel3d('/models/DD_Pant_Rack_Boutique.glb');
      }
    } else if (clothType !== 'Pant' && !isEdit && availableSizes.every((s) => PANT_SIZES.includes(s))) {
      applySizes(DEFAULT_TOP_SIZES);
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
      model3d,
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
            stock: availableColors.length > 0 ? easyTotalStock : (Number(stock) || 0),
            sku: sku.trim(),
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

            <Model3dUploader
              label="3D Boutique Rack / Pant Model (.GLB) — Optional"
              value={model3d}
              onChange={setModel3d}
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
                    ? `${availableColors.length} colour(s) × ${availableSizes.length || 1} size(s) · Total stock: ${easyTotalStock}`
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
                        onClick={() => applySizes(['XS', 'S', 'M', 'L', 'XL', 'XXL'])}
                        className="px-2.5 py-1 rounded-lg bg-pink-500/15 border border-pink-400/40 text-pink-200 font-bold text-[11px] hover:bg-pink-500/25"
                      >
                        Full Top Sizes (XS–XXL)
                      </button>
                      <button
                        type="button"
                        onClick={() => applySizes(['28', '30', '32', '34', '36', '38', '40'])}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold text-[11px] hover:bg-amber-500/25"
                      >
                        Full Pant Sizes (28–40)
                      </button>
                      <button
                        type="button"
                        onClick={() => applySizes([])}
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
                    <div className="space-y-3 pt-2 border-t border-slate-800/80">
                      <div className="flex flex-wrap gap-1.5">
                        {availableSizes.map((sz) => (
                          <span key={sz} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-pink-500/30 text-pink-200 font-bold text-[11px]">
                            {sz}
                            <button type="button" onClick={() => toggleEasySize(sz)} className="text-slate-400 hover:text-white ml-0.5">×</button>
                          </span>
                        ))}
                      </div>

                      {/* Price per Size (Easy Add & Update) */}
                      <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/25 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-emerald-300 text-xs block">
                              Price for Each Size (₹) — Easy Add &amp; Update
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Different sizes can have different prices (or keep the main price ₹{price || 0}).
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="number"
                              min="1"
                              placeholder={`₹${price || 599}`}
                              value={bulkSizePrice}
                              onChange={(e) => setBulkSizePrice(e.target.value)}
                              className="w-20 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => applyAllSizesPrice(bulkSizePrice || price)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-[10px] hover:bg-emerald-500/30"
                            >
                              {bulkSizePrice ? 'Apply to All Sizes' : `Copy Base (₹${price || 0})`}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                          {availableSizes.map((sz) => {
                            const entry = sizePrices.find((p) => String(p.size).toLowerCase() === String(sz).toLowerCase());
                            const szPrice = entry ? entry.price : price;
                            const szOrig = entry ? entry.originalPrice : '';
                            return (
                              <div key={sz} className="p-2 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                                <label className="block text-[10px] font-bold text-amber-300">Size {sz}</label>
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] text-slate-400">₹</span>
                                  <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={szPrice}
                                    onChange={(e) => updateSingleSizePrice(sz, 'price', e.target.value)}
                                    className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-bold"
                                    title={`Selling price for Size ${sz}`}
                                  />
                                </div>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  placeholder={`MRP ${originalPrice || price || ''}`}
                                  value={szOrig}
                                  onChange={(e) => updateSingleSizePrice(sz, 'originalPrice', e.target.value)}
                                  className="w-full px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-[10px]"
                                  title={`Optional M.R.P. for Size ${sz}`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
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
                          setAvailableColors(
                            [
                              { name: 'Black', hex: '#111111' },
                              { name: 'White', hex: '#FFFFFF' },
                              { name: 'Navy Blue', hex: '#1E3A8A' },
                              { name: 'Grey', hex: '#6B7280' },
                              { name: 'Olive Green', hex: '#556B2F' },
                              { name: 'Beige', hex: '#D6C7B2' }
                            ].map((c) => buildColorEntry(c, availableSizes, 10))
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-pink-500/15 border border-pink-400/40 text-pink-200 font-bold text-[11px] hover:bg-pink-500/25"
                      >
                        Popular Colours
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvailableColors(COLOR_PRESETS.map((c) => buildColorEntry(c, availableSizes, 10)))}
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
                    <div className="space-y-4 pt-3 border-t border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-pink-200">
                          Each Colour — Photo &amp; Individual Stock ({availableColors.length} colour sections · Total Stock: {easyTotalStock})
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Enter different stock numbers for each pant colour &amp; size below.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {availableColors.map((color, colorIdx) => {
                          const colorTotal = availableSizes.length > 0 && Array.isArray(color.sizeStocks)
                            ? color.sizeStocks.reduce((sum, s) => sum + Math.max(0, Number(s.stock) || 0), 0)
                            : Math.max(0, Number(color.stock) || 0);
                          return (
                            <div key={color.name} className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-black text-amber-300">#{colorIdx + 1}</span>
                                  <span
                                    className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                                    style={{ backgroundColor: color.hex || '#111111' }}
                                  />
                                  <span className="font-bold text-white text-sm">{color.name}</span>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${colorTotal > 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                                    Stock: {colorTotal}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => toggleEasyColor(color)}
                                  className="px-2 py-1 rounded-lg bg-slate-900 text-rose-400 hover:bg-rose-500/20 font-bold text-[11px]"
                                >
                                  Remove
                                </button>
                              </div>

                              {/* Optional Photo for THIS Colour */}
                              <div className="space-y-2">
                                <ImageUploader
                                  label={`Photo for ${color.name} (optional — uses Main Photo if empty)`}
                                  value={color.image || ''}
                                  onChange={(val) => updateColorImage(color.name, val)}
                                />
                                {galleryImages.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-semibold text-slate-400 block">
                                      Or pick directly from your uploaded Extra Photos above:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {galleryImages.map((gImg, gIdx) => {
                                        const isPicked = color.image === gImg;
                                        return (
                                          <button
                                            key={gIdx}
                                            type="button"
                                            onClick={() => updateColorImage(color.name, isPicked ? '' : gImg)}
                                            className={`relative rounded-lg overflow-hidden border-2 transition-all ${
                                              isPicked ? 'border-pink-400 ring-2 ring-pink-400/40' : 'border-slate-700 hover:border-slate-500'
                                            }`}
                                            title={`Use Extra Photo #${gIdx + 1} for ${color.name}`}
                                          >
                                            <img src={gImg} alt="" className="w-10 h-10 object-cover" />
                                            <span className="absolute bottom-0 right-0 px-1 bg-black/75 text-[9px] font-bold text-white">
                                              #{gIdx + 1}
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Individual Stock per Size (or single stock if no sizes) */}
                              {availableSizes.length > 0 ? (
                                <div className="space-y-2 pt-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold text-slate-300">
                                      Stock per Size ({color.name}):
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min="0"
                                        placeholder="10"
                                        value={bulkFillValues[color.name] ?? ''}
                                        onChange={(e) => setBulkFillValues((prev) => ({ ...prev, [color.name]: e.target.value }))}
                                        className="w-16 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => applyBulkStockToColor(color.name)}
                                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[10px]"
                                      >
                                        Fill all
                                      </button>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {availableSizes.map((sz) => {
                                      const entry = (color.sizeStocks || []).find(
                                        (s) => s.size.toLowerCase() === sz.toLowerCase()
                                      );
                                      const qty = entry ? entry.stock : 0;
                                      return (
                                        <div key={sz} className="p-2 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                                          <label className="block text-[10px] font-bold text-amber-300">Size {sz}</label>
                                          <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={qty}
                                            onChange={(e) => updateColorSizeStock(color.name, sz, e.target.value)}
                                            className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-xs"
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <label className="block mb-1 text-[11px] font-bold text-slate-300">
                                    Stock for {color.name}
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={color.stock ?? 0}
                                    onChange={(e) => updateColorSingleStock(color.name, e.target.value)}
                                    className={`${inputClass} font-bold`}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Stock, SKU, Weight */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block mb-1 font-bold text-slate-300">
                      {availableColors.length > 0 ? 'Combined Total Stock (Auto)' : 'Available Stock'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={availableColors.length > 0 ? easyTotalStock : stock}
                      readOnly={availableColors.length > 0}
                      onChange={(e) => setStock(e.target.value)}
                      className={`${inputClass} font-bold`}
                    />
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
