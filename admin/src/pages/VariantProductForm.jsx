import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Save, ArrowLeft, Layers, Star, AlertTriangle } from 'lucide-react';
import API from '../services/api';
import { AdminSidebar } from '../components/AdminSidebar';
import { useToast } from '../context/ToastContext';
import { ImageUploader } from '../components/ImageUploader';
import { MultiImageUploader } from '../components/MultiImageUploader';

let draftKey = 0;
const newVariant = (overrides = {}) => ({
  key: `draft-${(draftKey += 1)}`,
  _id: undefined,
  name: '',
  image: '',
  gallery: [],
  price: '',
  stock: 0,
  sku: '',
  isDefault: false,
  ...overrides
});

const fromProduct = (product) => (product.variants || []).map((variant) => newVariant({
  key: String(variant._id),
  _id: variant._id,
  name: variant.name || '',
  image: variant.image || '',
  gallery: Array.isArray(variant.gallery) ? variant.gallery : [],
  price: variant.price ?? '',
  stock: variant.stock ?? 0,
  sku: variant.sku || '',
  isDefault: Boolean(variant.isDefault)
}));

const inputClass = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white';

/**
 * Create / edit a "Multiple Products / Variants" product: one parent listing
 * with several options (colours, designs), each with its own image, price and stock.
 */
export const VariantProductForm = ({ initialProduct = null }) => {
  const isEdit = Boolean(initialProduct);
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(initialProduct?.name || '');
  const [slug, setSlug] = useState(initialProduct?.slug || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [categoryName, setCategoryName] = useState(initialProduct?.categoryName || '');
  const [price, setPrice] = useState(initialProduct?.price ?? '');
  const [originalPrice, setOriginalPrice] = useState(initialProduct?.originalPrice ?? '');
  const [tag, setTag] = useState(initialProduct?.tag || '');
  const [image, setImage] = useState(initialProduct?.image || '');
  const [galleryImages, setGalleryImages] = useState(initialProduct?.galleryImages || []);
  const [status, setStatus] = useState(initialProduct?.status || 'ACTIVE');
  const [variants, setVariants] = useState(() => {
    const existing = initialProduct ? fromProduct(initialProduct) : [];
    return existing.length > 0 ? existing : [newVariant({ isDefault: true })];
  });

  const totals = useMemo(() => ({
    stock: variants.reduce((sum, variant) => sum + (Number(variant.stock) || 0), 0),
    soldOut: variants.filter((variant) => Number(variant.stock) <= 0).length
  }), [variants]);

  const updateVariant = (key, field, value) => {
    setVariants((list) => list.map((variant) => (variant.key === key ? { ...variant, [field]: value } : variant)));
  };

  const setDefault = (key) => {
    setVariants((list) => list.map((variant) => ({ ...variant, isDefault: variant.key === key })));
  };

  const addVariant = () => setVariants((list) => [...list, newVariant()]);

  const removeVariant = (key) => {
    setVariants((list) => {
      const remaining = list.filter((variant) => variant.key !== key);
      if (remaining.length > 0 && !remaining.some((variant) => variant.isDefault)) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
  };

  const validate = () => {
    if (!name.trim()) return 'Please enter a product name';
    if (!(Number(price) > 0)) return 'Please enter a base price greater than 0';
    if (!description.trim()) return 'Please enter a description';
    if (!image) return 'Please upload a main product image';
    if (variants.length === 0) return 'Add at least one variant';
    const names = new Set();
    for (const [index, variant] of variants.entries()) {
      const label = variant.name.trim() || `Variant #${index + 1}`;
      if (!variant.name.trim()) return `Variant #${index + 1} needs a name`;
      const key = variant.name.trim().toLowerCase();
      if (names.has(key)) return `Variant name "${variant.name.trim()}" is used twice`;
      names.add(key);
      const stock = Number(variant.stock);
      if (!Number.isInteger(stock) || stock < 0) return `Stock for ${label} must be a whole number of 0 or more`;
      if (variant.price !== '' && !(Number(variant.price) > 0)) return `Price for ${label} must be greater than 0, or left empty`;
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
    const payload = {
      productType: 'VARIANT',
      name: name.trim(),
      slug: slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
      description: description.trim(),
      fullDescription: description.trim(),
      categoryName: categoryName.trim() || 'Mystery Box',
      price: Number(price),
      originalPrice: Number(originalPrice) > 0 ? Number(originalPrice) : Number(price),
      tag: tag.trim(),
      image,
      galleryImages,
      status,
      variants: variants.map((variant) => ({
        ...(variant._id ? { _id: variant._id } : {}),
        name: variant.name.trim(),
        image: variant.image || '',
        gallery: variant.gallery,
        price: variant.price === '' ? null : Number(variant.price),
        stock: Number(variant.stock),
        sku: variant.sku.trim(),
        isDefault: variant.isDefault
      }))
    };

    // Payloads can carry several base64 images, so allow a long upload.
    const saveConfig = { timeout: 120000 };
    try {
      if (isEdit) {
        await API.put(`/products/${initialProduct._id}`, payload, saveConfig);
        addToast('Product and variants updated');
      } else {
        await API.post('/products', payload, saveConfig);
        addToast('Product with variants published to the customer website!');
      }
      navigate('/admin/products');
    } catch (err) {
      const statusCode = err.response?.status;
      let message = err.response?.data?.message || 'Failed to save product';
      if (err.code === 'ECONNABORTED') message = 'Saving took too long. Try smaller images, then save again.';
      else if (statusCode === 413) message = 'Images are too large. Use smaller photos (or image URLs) and try again.';
      else if (statusCode === 401) message = 'Your admin session expired. Please log in again and re-submit the product.';
      addToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[#0c0a17] w-full max-w-full overflow-x-clip">
      <AdminSidebar />

      <main className="flex-1 w-full max-w-full min-w-0 p-4 sm:p-8 space-y-6 overflow-y-auto">
        <div className="flex items-center gap-3 pb-4 border-b border-purple-500/20">
          <Link
            to={isEdit ? '/admin/products' : '/admin/products/new'}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-white font-display flex items-center gap-2">
              <Layers className="w-6 h-6 text-amber-400" />
              {isEdit ? `Edit: ${initialProduct.name}` : 'New Product with Variants'}
            </h1>
            <p className="text-xs text-slate-400">One listing on the website. Each variant has its own image, price and stock.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* 1. Parent product */}
          <section className="glass-panel p-6 rounded-3xl border border-purple-500/20 space-y-4">
            <h3 className="text-base font-bold text-white font-display border-b border-slate-800 pb-2">1. Parent Product Details</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-name">Product Name</label>
                <input id="vp-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Premium Watch" className={inputClass} />
              </div>
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-category">Category</label>
                <input id="vp-category" type="text" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="e.g. Watches" className={inputClass} />
              </div>
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-price">Base Price (₹)</label>
                <input id="vp-price" type="number" min="1" step="1" required value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputClass} font-bold`} />
                <p className="mt-1 text-[10px] text-slate-500">Used by every variant that has no price of its own.</p>
              </div>
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-mrp">Original Price / M.R.P. (₹, optional)</label>
                <input id="vp-mrp" type="number" min="0" step="1" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-tag">Badge Tag (optional)</label>
                <input id="vp-tag" type="text" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="e.g. NEW" className={inputClass} />
              </div>
              <div>
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-status">Product Status</label>
                <select id="vp-status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} font-bold`}>
                  <option value="ACTIVE">ACTIVE (Visible on Customer Site)</option>
                  <option value="INACTIVE">INACTIVE (Hidden from Customer Site)</option>
                  <option value="DRAFT">DRAFT (Draft Mode)</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block mb-1 font-bold text-slate-300" htmlFor="vp-slug">URL Slug (auto-generated if blank)</label>
                <input id="vp-slug" type="text" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="premium-watch" className={`${inputClass} font-mono`} />
              </div>
            </div>

            <ImageUploader label="Main Product Image (File Upload or URL)" value={image} onChange={setImage} />

            <MultiImageUploader
              label="More Product Photos (optional)"
              hint="Shown for the product as a whole, e.g. packaging or lifestyle shots."
              value={galleryImages}
              onChange={setGalleryImages}
            />

            <div>
              <label className="block mb-1 font-bold text-slate-300 text-xs" htmlFor="vp-description">Description</label>
              <textarea id="vp-description" rows="3" required value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} text-xs`} />
            </div>
          </section>

          {/* 2. Variants */}
          <section className="glass-panel p-6 rounded-3xl border border-amber-500/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-amber-300 font-display">2. Variants</h3>
                <p className="text-xs text-slate-400">
                  {variants.length} variant{variants.length === 1 ? '' : 's'} · {totals.stock} in stock in total
                  {totals.soldOut > 0 && <span className="text-rose-300"> · {totals.soldOut} out of stock</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={addVariant}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs uppercase flex items-center gap-1 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" /> Add Variant
              </button>
            </div>

            {variants.length === 0 && (
              <p className="flex items-center gap-2 text-xs text-rose-300"><AlertTriangle className="w-4 h-4" /> Add at least one variant.</p>
            )}

            <div className="space-y-4">
              {variants.map((variant, index) => {
                const stock = Number(variant.stock) || 0;
                return (
                  <div key={variant.key} className={`p-4 rounded-2xl bg-slate-900/90 border space-y-3 ${variant.isDefault ? 'border-amber-400/60' : 'border-slate-800'}`}>
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-xs text-amber-400">Variant #{index + 1}</span>
                        {stock <= 0 && <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 text-[10px] font-bold">Out of stock</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300 cursor-pointer">
                          <input
                            type="radio"
                            name="default-variant"
                            checked={variant.isDefault}
                            onChange={() => setDefault(variant.key)}
                            className="text-amber-500 focus:ring-0"
                          />
                          <Star className={`w-3.5 h-3.5 ${variant.isDefault ? 'text-amber-400 fill-amber-400' : 'text-slate-500'}`} /> Default
                        </label>
                        <button
                          type="button"
                          onClick={() => removeVariant(variant.key)}
                          className="p-1.5 rounded-lg bg-slate-950 text-rose-400 hover:text-white"
                          aria-label={`Remove ${variant.name || `variant ${index + 1}`}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="grid grid-cols-2 gap-3 text-xs content-start">
                        <div className="col-span-2">
                          <label className="block mb-1 text-[11px] font-bold text-slate-300">Variant Name</label>
                          <input
                            type="text"
                            required
                            value={variant.name}
                            onChange={(e) => updateVariant(variant.key, 'name', e.target.value)}
                            placeholder="e.g. Black, Silver, Gold"
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                          />
                        </div>
                        <div>
                          <label className="block mb-1 text-[11px] font-bold text-slate-300">Stock Quantity</label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            required
                            value={variant.stock}
                            onChange={(e) => updateVariant(variant.key, 'stock', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-bold"
                          />
                        </div>
                        <div>
                          <label className="block mb-1 text-[11px] text-slate-400">Price (₹, optional)</label>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={variant.price}
                            onChange={(e) => updateVariant(variant.key, 'price', e.target.value)}
                            placeholder={price ? `Base ₹${price}` : 'Base price'}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block mb-1 text-[11px] text-slate-400">SKU (optional)</label>
                          <input
                            type="text"
                            value={variant.sku}
                            onChange={(e) => updateVariant(variant.key, 'sku', e.target.value)}
                            placeholder="e.g. PW-GOLD"
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                          />
                        </div>
                      </div>

                      <div className="space-y-4">
                        <ImageUploader
                          label="Variant Image (uses the main image if empty)"
                          value={variant.image}
                          onChange={(img) => updateVariant(variant.key, 'image', img)}
                        />
                        <MultiImageUploader
                          label="More Photos of This Variant"
                          hint="Front, back, side, close-up... Customers swipe through them on the product page."
                          value={variant.gallery}
                          onChange={(photos) => updateVariant(variant.key, 'gallery', photos)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-pink-500 via-purple-600 to-amber-500 text-white font-black text-sm uppercase tracking-wider shadow-xl shadow-pink-500/20 hover:scale-[1.01] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Save className="w-5 h-5" />
            {saving ? 'Publishing Changes...' : isEdit ? 'SAVE & PUBLISH UPDATES' : 'PUBLISH PRODUCT WITH VARIANTS'}
          </button>
        </form>
      </main>
    </div>
  );
};
