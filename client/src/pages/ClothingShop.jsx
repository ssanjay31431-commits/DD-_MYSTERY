import React, { useEffect, useState } from 'react';
import { Shirt, Search, Sparkles } from 'lucide-react';
import API from '../services/api';
import { ProductCard } from '../components/product/ProductCard';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { EmptyState } from '../components/common/EmptyState';

const CLOTH_FILTERS = ['All', 'T-Shirt', 'Hoodie', 'Shirt', 'Pant', 'Jacket', 'Co-ord'];

export const ClothingShop = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const combinedQuery = [activeFilter === 'All' ? '' : activeFilter, searchTerm.trim()]
      .filter(Boolean)
      .join(' ');

    const debounce = setTimeout(() => {
      setLoading(true);
      setError('');
      API.get('/products', {
        params: {
          category: 'DD Clothing',
          page,
          limit: 12,
          ...(combinedQuery ? { search: combinedQuery } : {})
        },
        signal: controller.signal
      })
        .then(({ data }) => {
          if (Array.isArray(data)) {
            setProducts(data);
            setHasNext(false);
            return;
          }
          setProducts(Array.isArray(data?.products) ? data.products : []);
          setHasNext(Boolean(data?.hasNext));
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          console.error('Clothing catalog request failed:', err);
          setError(err.response?.data?.message || 'Clothing products could not be loaded. Please try again.');
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [page, searchTerm, activeFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Header Banner */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="eyebrow inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFF7FA] border border-[#F3BFD1]">
          <Shirt className="w-3.5 h-3.5 text-[#B03A6C]" /> DD Clothing Collection
        </span>
        <h1 className="text-3xl sm:text-4xl font-semibold text-[#111111] tracking-tight">
          DD Clothing Store
        </h1>
        <p className="text-neutral-600 text-sm sm:text-base">
          Fresh streetwear, tees, hoodies, and pants from DDMarket. Select your size and colour right here and go straight to payment!
        </p>
      </div>

      {/* Search + Category Filter Pills */}
      <div className="max-w-2xl mx-auto space-y-4">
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
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="btn btn-secondary h-10 px-5 text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm font-medium text-neutral-600">Page {page}</span>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => setPage((current) => current + 1)}
            className="btn btn-secondary h-10 px-5 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};
