import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Package, Layers, Check } from 'lucide-react';
import API from '../services/api';
import { AdminSidebar } from '../components/AdminSidebar';
import { ProductForm } from './ProductForm';
import { VariantProductForm } from './VariantProductForm';

const OPTIONS = [
  {
    type: 'single',
    icon: Package,
    title: 'Individual Product',
    description: 'One product with its own price, image and stock. Works exactly like before.',
    points: ['Single price and stock', '"What\'s Inside?" box items', 'Best for mystery box tiers'],
    accent: 'border-purple-500/30 hover:border-purple-400',
    iconClass: 'bg-purple-500/15 text-purple-300'
  },
  {
    type: 'variant',
    icon: Layers,
    title: 'Multiple Products / Variants',
    description: 'One product listing with several colours or designs, e.g. a watch in Black, Silver, Gold and Rose Gold.',
    points: ['One listing, many options', 'Separate image, price & stock per variant', 'Each variant sells out on its own'],
    accent: 'border-amber-500/30 hover:border-amber-400',
    iconClass: 'bg-amber-500/15 text-amber-300'
  }
];

/** /admin/products/new — choose the kind of product, then show its form. */
export const AddProductChooser = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const type = searchParams.get('type');

  if (type === 'single') return <ProductForm />;
  if (type === 'variant') return <VariantProductForm />;

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[#0c0a17] w-full max-w-full overflow-x-clip">
      <AdminSidebar />

      <main className="flex-1 w-full max-w-full min-w-0 p-4 sm:p-8 space-y-6 overflow-y-auto">
        <div className="flex items-center gap-3 pb-4 border-b border-purple-500/20">
          <Link
            to="/admin/products"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            aria-label="Back to products"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-white font-display">Add Product</h1>
            <p className="text-xs text-slate-400">What kind of product are you adding?</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 max-w-4xl">
          {OPTIONS.map(({ type: optionType, icon: Icon, title, description, points, accent, iconClass }) => (
            <button
              key={optionType}
              type="button"
              onClick={() => navigate(`/admin/products/new?type=${optionType}`)}
              className={`glass-panel text-left p-6 rounded-3xl border-2 ${accent} transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 group`}
            >
              <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${iconClass}`}>
                <Icon className="w-6 h-6" />
              </span>
              <h2 className="mt-4 text-lg font-black text-white font-display">{title}</h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">{description}</p>
              <ul className="mt-4 space-y-1.5">
                {points.map((point) => (
                  <li key={point} className="flex items-center gap-2 text-xs text-slate-300">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {point}
                  </li>
                ))}
              </ul>
              <span className="mt-5 inline-flex items-center text-xs font-bold text-purple-300 group-hover:text-white">
                Continue →
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
};

/** /admin/products/edit/:id — open the form that matches the product's type. */
export const EditProductRouter = () => {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true, product: null, error: '' });

  useEffect(() => {
    let active = true;
    API.get(`/products/${id}`)
      .then(({ data }) => active && setState({ loading: false, product: data, error: '' }))
      .catch((err) => active && setState({ loading: false, product: null, error: err.response?.data?.message || 'Failed to load product details' }));
    return () => { active = false; };
  }, [id]);

  if (state.loading) {
    return <div className="min-h-screen bg-[#0c0a17] flex items-center justify-center text-sm font-bold text-slate-300">Loading product...</div>;
  }
  if (state.error) {
    return (
      <div className="min-h-screen bg-[#0c0a17] flex flex-col items-center justify-center gap-3 text-sm">
        <p className="text-rose-300" role="alert">{state.error}</p>
        <Link to="/admin/products" className="font-bold text-purple-300 hover:text-white">Back to products</Link>
      </div>
    );
  }
  return state.product?.productType === 'VARIANT'
    ? <VariantProductForm initialProduct={state.product} />
    : <ProductForm />;
};
