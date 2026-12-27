import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Shirt } from 'lucide-react';
import API from '../../services/api';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { OptimizedImage } from '../../components/common/OptimizedImage';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

const DEFAULT_CLOTH_SIZES = ['S', 'M', 'L', 'XL'];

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
  const [stock, setStock] = useState(100);
  const [useSizes, setUseSizes] = useState(true);
  const [sizes, setSizes] = useState(() =>
    DEFAULT_CLOTH_SIZES.map((s, idx) => ({ name: s, stock: 25, isDefault: idx === 1 }))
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
      setStock(prod.stock || 100);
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
      setUseSizes(true);
      setSizes(DEFAULT_CLOTH_SIZES.map((s, idx) => ({ name: s, stock: 25, isDefault: idx === 1 })));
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
        : { stock: Math.max(0, Number(stock) || 0), contents: [] })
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1 font-bold text-[#111111]">Cloth Name *</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
              </div>
              <div>
                <label className="block mb-1 font-bold text-[#111111]">Cloth Type (T-Shirt / Hoodie)</label>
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

            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 font-bold text-[#111111]">
                <input type="checkbox" checked={useSizes} onChange={(e) => setUseSizes(e.target.checked)} />
                Multiple Sizes (S, M, L, XL)
              </label>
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
                <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Stock" className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-[#111111]" />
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
