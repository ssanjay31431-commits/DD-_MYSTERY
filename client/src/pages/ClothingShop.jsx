import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shirt, Search } from 'lucide-react';
import API from '../services/api';
import { ProductCard } from '../components/product/ProductCard';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { EmptyState } from '../components/common/EmptyState';

const BoutiqueRack3DViewer = lazy(() =>
  import('../components/product/BoutiqueRack3DViewer').then((m) => ({ default: m.BoutiqueRack3DViewer }))
);

const CLOTH_FILTERS = ['All', 'T-Shirt', 'Hoodie', 'Shirt', 'Pant', 'Jacket', 'Co-ord'];

export const ClothingShop = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [error, setError] = useState('');
  const [rackColor, setRackColor] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = { category: 'DD Clothing', page, limit: 12 };
        if (searchTerm.trim()) params.search = searchTerm.trim();
        if (activeFilter !== 'All') params.tag = activeFilter;
        const { data } = await API.get('/products', { params, signal: controller.signal });
        setProducts(Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : []);
        setHasNext(Boolean(data?.hasNext));
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.response?.data?.message || 'Unable to load DD Clothing right now.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, searchTerm, activeFilter]);

  const firstPantProduct = useMemo(
    () => products.find((p) => /pant|trouser/i.test(`${p.tag || ''} ${p.name || ''}`)) || products[0] || null,
    [products]
  );

  const handleRackSelectColor = (colorLabel) => {
    setRackColor(colorLabel);
    if (firstPantProduct?._id) {
      navigate(`/product/${firstPantProduct._id}?color=${encodeURIComponent(colorLabel)}`);
    } else {
      setActiveFilter('Pant');
      document.getElementById('clothing-catalog-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full">
      {/* Full-Bleed Unframed 3D Boutique Showroom Background (Exact VELOURA Experience) */}
      <section className="w-full bg-[#0c0706]">
        <Suspense
          fallback={
            <div className="w-full h-[76vh] min-h-[520px] max-h-[820px] bg-[#0c0706] flex flex-col items-center justify-center gap-3 text-[#e8d5c0]">
              <div className="w-7 h-7 rounded-full border-2 border-amber-300 border-t-transparent animate-spin" />
              <span
                className="text-lg italic tracking-wider"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                Entering DDMarket Showroom...
              </span>
            </div>
          }
        >
          <BoutiqueRack3DViewer
            modelUrl="/models/DD_Boutique_Pant_Rack.glb"
            activeColor={rackColor}
            onHoverPantColor={(c) => setRackColor(c)}
            onSelectPantColor={handleRackSelectColor}
            heightClass="h-[74vh] min-h-[520px] max-h-[800px]"
            title="DDMARKET"
            subtitle="FORMAL PANTS · STUDIO COLLECTION"
            priceLabel={firstPantProduct?.price ? `₹${firstPantProduct.price}` : '₹1,099'}
            frameless
            showEditorialHeader
          />
        </Suspense>
      </section>

      {/* Catalog Section Below */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="eyebrow inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFF7FA] border border-[#F3BFD1]">
            <Shirt className="w-3.5 h-3.5 text-[#B03A6C]" /> DD Clothing Collection
          </span>
          <h1
            className="text-3xl sm:text-4xl font-medium text-[#111111] tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Tailored Streetwear &amp; Formal Pants
          </h1>
          <p className="text-neutral-600 text-sm">
            Hover or click any trouser on the 3D rack above, or browse and pick your colour and size below.
          </p>
        </div>

        {/* Search + Category Filter Pills */}
        <div id="clothing-catalog-grid" className="max-w-2xl mx-auto space-y-4 scroll-mt-6">
          <div className="max-w-md mx-auto relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search tees, hoodies, pants, shirts..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="input pl-11 pr-4 py-3 rounded-full text-sm placeholder:text-neutral-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {CLOTH_FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => {
                    setActiveFilter(filter);
                    setPage(1);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-[#111111]'
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <CardSkeleton /><CardSkeleton /><CardSkeleton />
          </div>
        ) : error ? (
          <div className="text-center text-sm text-rose-600" role="alert">{error}</div>
        ) : products.length === 0 ? (
          <EmptyState
            title="No Clothing Items Yet"
            description="New DD Clothing drops are being added from the Admin Dashboard. Check back soon or explore our Mystery Boxes!"
            icon={Shirt}
            actionText="Explore Mystery Boxes"
            actionLink="/shop"
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}

        {!loading && !error && products.length > 0 && (
          <div className="flex items-center justify-center gap-4 pt-4">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage((c) => Math.max(1, c - 1))}
              className="btn-secondary px-5 py-2.5 text-sm disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-neutral-600">Page {page}</span>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => setPage((c) => c + 1)}
              className="btn-secondary px-5 py-2.5 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
