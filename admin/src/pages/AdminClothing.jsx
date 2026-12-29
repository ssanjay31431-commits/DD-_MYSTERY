import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Edit3, Copy, Trash2, Eye, Shirt, Check, X } from 'lucide-react';
import API from '../services/api';
import { AdminSidebar } from '../components/AdminSidebar';
import { OptimizedImage } from '../components/OptimizedImage';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';

export const AdminClothing = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewProduct, setPreviewProduct] = useState(null);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [error, setError] = useState('');
  const { addToast } = useToast();
  const navigate = useNavigate();

  const fetchClothing = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await API.get('/products', {
        params: { includeInactive: true, category: 'DD Clothing', page, limit: 12 }
      });
      setProducts(data.products || (Array.isArray(data) ? data : []));
      setHasNext(Boolean(data.hasNext));
    } catch (err) {
      console.error('Admin clothing request failed:', err);
      setError(err.response?.data?.message || 'Clothing products could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClothing();
  }, [page]);

  const handleDuplicate = async (id) => {
    try {
      const { data } = await API.post(`/products/${id}/duplicate`);
      addToast(`Clothing product cloned as "${data.name}"`);
      fetchClothing();
    } catch {
      addToast('Duplication failed', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this clothing product?')) return;
    try {
      await API.delete(`/products/${id}`);
      addToast('Clothing product removed');
      fetchClothing();
    } catch {
      addToast('Delete failed', 'error');
    }
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[#0c0a17] w-full max-w-full overflow-x-clip">
      <AdminSidebar />

      <main className="flex-1 w-full max-w-full min-w-0 p-4 sm:p-8 space-y-6 overflow-y-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-purple-500/20">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white font-display flex items-center gap-2">
              <Shirt className="w-6 h-6 text-pink-400" /> DD Clothing Catalog
            </h1>
            <p className="text-xs text-slate-400">
              Dedicated clothing section — add T-shirts, hoodies, shirts, sizes, photos, and stock for the DD Clothing store.
            </p>
          </div>

          <Link
            to="/admin/clothing/new"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white font-bold text-xs uppercase flex items-center gap-1.5 shadow-lg shadow-pink-500/20 shrink-0"
          >
            <Plus className="w-4 h-4" /> Add New Cloth
          </Link>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 font-bold text-sm">
            Fetching DD Clothing catalog from MongoDB...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-rose-300" role="alert">{error}</div>
        ) : products.length === 0 ? (
          <div className="p-8 sm:p-12 glass-panel rounded-3xl border border-purple-500/20 text-center space-y-4 max-w-lg mx-auto">
            <Shirt className="w-12 h-12 text-pink-400 mx-auto" />
            <h3 className="text-lg font-bold text-white font-display">No Clothing Products Added Yet</h3>
            <p className="text-xs text-slate-400">
              Add your first DD Clothing item here with sizes (S, M, L, XL), photos, and pricing to display it in the DD Clothing tab on the customer website!
            </p>
            <div className="pt-2">
              <Link
                to="/admin/clothing/new"
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white font-bold text-xs uppercase inline-flex items-center gap-2 shadow-lg shadow-pink-500/30"
              >
                <Plus className="w-4 h-4" /> Add First Cloth Product
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {products.map((prod) => (
              <div key={prod._id} className="glass-panel p-5 rounded-3xl border border-purple-500/20 flex flex-col justify-between space-y-4">
                <div>
                  <div className="relative mb-3">
                    <OptimizedImage src={prod.image} alt={prod.name} sizes="(max-width: 640px) 100vw, 33vw" className="w-full h-44 object-cover rounded-2xl" />
                    <span className={`absolute top-3 right-3 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      prod.status === 'ACTIVE'
                        ? 'bg-emerald-500 text-slate-950'
                        : prod.status === 'OUT_OF_STOCK'
                        ? 'bg-rose-500 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}>
                      {prod.status}
                    </span>
                    {prod.tag && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/80 border border-white/15 text-[10px] font-bold text-white uppercase">
                        {prod.tag}
                      </span>
                    )}
                    {prod.hasModel3d && (
                      <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-amber-400/90 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow">
                        3D GLB
                      </span>
                    )}
                  </div>

                  <div className="flex justify-between items-start gap-2 mb-1">
                    <h3 className="font-bold text-white text-base">{prod.name}</h3>
                    <span className="text-base font-black text-pink-400 font-display shrink-0">₹{prod.price}</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{prod.description}</p>

                  {prod.productType === 'VARIANT' ? (
                    <div className="mt-3 p-2.5 rounded-xl bg-slate-900/80 border border-amber-500/30 space-y-1.5 text-[11px] font-bold">
                      <div className="flex justify-between text-amber-300">
                        <span>{prod.variants?.length || 0} Sizes / Options</span>
                        <span>Total stock: {prod.stock}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(prod.variants || []).map((variant) => (
                          <span
                            key={variant._id}
                            className={`px-2 py-0.5 rounded-md ${variant.stock > 0 ? 'bg-slate-800 text-slate-200' : 'bg-rose-500/15 text-rose-300'}`}
                          >
                            {variant.name}: {variant.stock}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 text-[11px] text-amber-300 font-bold">
                      <div className="flex justify-between">
                        <span>
                          {prod.availableSizes?.length ? `${prod.availableSizes.length} Sizes` : 'Single Size'}
                          {prod.availableColors?.length ? ` · ${prod.availableColors.length} Colours` : ''}
                        </span>
                        <span>Stock: {prod.stock}</span>
                      </div>
                      {(prod.availableSizes?.length > 0 || prod.availableColors?.length > 0) && (
                        <div className="flex flex-wrap gap-1">
                          {(prod.availableSizes || []).map((sz) => {
                            const sp = (prod.sizePrices || []).find((p) => String(p.size).toLowerCase() === String(sz).toLowerCase());
                            return (
                              <span key={sz} className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200">
                                {sz}{sp && sp.price > 0 && sp.price !== prod.price ? ` · ₹${sp.price}` : ''}
                              </span>
                            );
                          })}
                          {(prod.availableColors || []).map((col) => (
                            <span key={col.name} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 text-pink-200">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.hex || '#111111' }} />
                              {col.name}{col.stock !== null && col.stock !== undefined ? `: ${col.stock}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setPreviewProduct(prod)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5 text-purple-400" /> Preview
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDuplicate(prod._id)}
                      className="p-2 rounded-xl bg-slate-900 text-amber-400 hover:bg-amber-500/20"
                      title="Duplicate Cloth"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => navigate(`/admin/clothing/edit/${prod._id}`)}
                      className="p-2 rounded-xl bg-slate-900 text-purple-400 hover:bg-purple-500/20"
                      title="Edit Cloth"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(prod._id)}
                      className="p-2 rounded-xl bg-slate-900 text-rose-400 hover:bg-rose-500/20"
                      title="Delete Cloth"
                    >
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
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="px-4 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-sm font-bold text-white disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-slate-400">Page {page}</span>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => setPage((current) => current + 1)}
              className="px-4 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-sm font-bold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}

        <Modal
          isOpen={Boolean(previewProduct)}
          onClose={() => setPreviewProduct(null)}
          title={previewProduct ? `Preview: ${previewProduct.name}` : ''}
          maxWidth="max-w-2xl"
        >
          {previewProduct && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <OptimizedImage src={previewProduct.image} alt={previewProduct.name} sizes="160px" className="w-36 h-36 rounded-2xl object-cover shrink-0 border border-purple-500/30" />
                <div className="space-y-1.5 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-bold text-[10px]">
                      {previewProduct.tag || 'DD Clothing'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${previewProduct.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {previewProduct.status}
                    </span>
                  </div>
                  <h4 className="text-xl font-black text-white font-display">{previewProduct.name}</h4>
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="text-xl font-black text-amber-400">₹{previewProduct.price}</span>
                    {previewProduct.originalPrice > previewProduct.price && (
                      <span className="text-xs text-slate-400 line-through">₹{previewProduct.originalPrice}</span>
                    )}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300">{previewProduct.description}</p>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  onClick={() => {
                    const id = previewProduct._id;
                    setPreviewProduct(null);
                    navigate(`/admin/clothing/edit/${id}`);
                  }}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Cloth
                </button>
              </div>
            </div>
          )}
        </Modal>
      </main>
    </div>
  );
};
