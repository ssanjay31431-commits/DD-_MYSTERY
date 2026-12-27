import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Star,
  CheckCircle2,
  ShieldCheck,
  Truck,
  Gift,
  Sparkles,
  RotateCw,
  Award,
  Plus,
  Package,
  Clock
} from 'lucide-react';
import API from '../services/api';
import { ProductCard } from '../components/product/ProductCard';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { OptimizedImage } from '../components/common/OptimizedImage';

const HERO_CARD_THEMES = [
  { gradient: 'hero-card-blue', eyebrow: 'Surprise with', badge: 'Most Popular' },
  { gradient: 'hero-card-green', eyebrow: 'Celebrate with', badge: null },
  { gradient: 'hero-card-peach', eyebrow: 'Collect with', badge: null },
];

const TRUST_STRIP = [
  { icon: ShieldCheck, label: 'No surprises, upfront pricing' },
  { icon: Sparkles, label: '100% customizable themes' },
  { icon: Truck, label: 'Pan-India safe delivery' },
  { icon: CheckCircle2, label: 'Safe Cashfree checkout' },
  { icon: Award, label: 'Lucky Reward spin included' },
  { icon: Gift, label: 'Handpicked collectibles' },
];

const BUDGET_TIERS = [
  { price: 199, label: 'Choco Starter', desc: 'Full-size chocolates & 5 surprise gifts inside.', tag: 'Best Value' },
  { price: 499, label: '90s & Signature', desc: '16+ nostalgic collectibles, toys & scratch reward.', tag: 'Most Popular' },
  { price: 999, label: 'Collector Edition', desc: 'Limited drops, movie tickets & grand keepsakes.', tag: 'Premium' },
];

const HOME_FAQS = [
  {
    q: 'What is inside a DDMarket Mystery Box?',
    a: 'Each mystery box is curated to match your selected tier and theme — packed with brand chocolates, collectibles, retro toys, custom greeting cards, stickers, and a Lucky Reward spin.'
  },
  {
    q: 'Can I customize my box with a name and theme?',
    a: 'Yes. Open our Live Box Customizer to add the recipient name, celebration date, favorite color, theme (Marvel, Anime, Luxury, Nostalgia & more), and a personal note.'
  },
  {
    q: 'How does the Lucky Reward Wheel work?',
    a: 'Once your online payment is confirmed via Cashfree, your Order Confirmation page unlocks a verified Lucky Reward Wheel spin for cashback vouchers, free keychains, or 20% discount codes.'
  },
  {
    q: 'How long does shipping take across India?',
    a: 'Standard delivery takes 3 to 5 business days across India with protective packaging and live step-by-step order tracking.'
  }
];

const TrustStars = ({ count = 5 }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => (
      <span
        key={i}
        className="inline-flex items-center justify-center w-4 h-4 rounded-[2px] bg-[#00B67A] text-white"
      >
        <Star className="w-2.5 h-2.5 fill-white text-white" />
      </span>
    ))}
  </span>
);

export const Home = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [marvelProduct, setMarvelProduct] = useState(null);
  const [themes, setThemes] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [selectedTierPrice, setSelectedTierPrice] = useState(499);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setProductsError('');

    API.get('/products', { params: { limit: 6, excludeCategory: 'DD Clothing' }, signal: controller.signal })
      .then(({ data }) => setProducts(Array.isArray(data) ? data.slice(0, 6) : data.products || []))
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error('Home product request failed:', err);
        setProductsError(err.response?.data?.message || 'Products could not be loaded. Please try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    API.get('/products', { params: { search: 'marvel', limit: 5 }, signal: controller.signal })
      .then(({ data }) => {
        const list = Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : [];
        setMarvelProduct(list.find((p) => /marvel/i.test(p.name || '')) || null);
      })
      .catch(() => {});

    API.get('/themes', { signal: controller.signal })
      .then(({ data }) => setThemes(Array.isArray(data) ? data : []))
      .catch(() => {});

    API.get('/reviews', { signal: controller.signal })
      .then(({ data }) => setReviews(Array.isArray(data) ? data.slice(0, 3) : []))
      .catch(() => {});

    return () => controller.abort();
  }, []);

  const heroProducts = products.slice(0, 3);
  const showcaseProduct = marvelProduct || products[0] || null;
  const customizeTarget = products.find((p) => p.price === 499) || products[0];
  const activeTier = BUDGET_TIERS.find((t) => t.price === selectedTierPrice) || BUDGET_TIERS[1];
  const matchingTierProduct =
    products.find((p) => p.price === selectedTierPrice) ||
    products.find((p) => Math.abs((p.price || 0) - selectedTierPrice) <= 200) ||
    products[0];

  return (
    <div className="bg-white text-[#111111]">

      {/* ====================================================================
          1. HERO SECTION (Clean White Editorial + 3 Gradient Product Cards)
      ==================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 sm:pt-10 lg:pt-12">
        {/* Trust rating bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] font-medium text-neutral-700">
          <TrustStars />
          <span className="font-semibold text-[#111111]">4.9</span>
          <span className="text-neutral-300">|</span>
          <span className="text-neutral-600">10,000+ happy surprises</span>
        </div>

        {/* Hero Headline + Right-Aligned CTA */}
        <div className="mt-4 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <h1 className="text-[2.25rem] sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.06] tracking-[-0.035em] text-[#111111]">
              <span className="block text-[#6D7AB2]">Your partner in surprise</span>
              <span className="block">and mystery box gifting</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base text-neutral-500 max-w-xl">
              Look, feel, and celebrate every moment with curated mystery boxes tailored to their favorite theme.
            </p>
          </div>

          <div className="shrink-0">
            <Link to="/shop" className="btn btn-primary h-11 px-6 text-sm font-medium">
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* 3-Card Pastel Gradient Showcase Row */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
          {loading ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="rounded-2xl skeleton h-[300px] sm:h-[330px]" />
            ))
          ) : heroProducts.length > 0 ? (
            heroProducts.map((product, idx) => {
              const style = HERO_CARD_THEMES[idx % HERO_CARD_THEMES.length];
              return (
                <Link
                  key={product._id}
                  to={`/product/${product._id}`}
                  className={`group relative ${style.gradient} rounded-2xl p-5 sm:p-6 min-h-[290px] sm:min-h-[330px] flex flex-col justify-between overflow-hidden transition-transform duration-300 hover:-translate-y-1 shadow-sm hover:shadow-xl`}
                >
                  <div className="flex items-center justify-between gap-2 relative z-10 min-h-[26px]">
                    {style.badge ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/95 text-[#111111] text-xs font-semibold shadow-sm">
                        {style.badge}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="text-xs font-semibold text-white/90 bg-black/15 backdrop-blur-sm px-2.5 py-1 rounded-full">
                      ₹{product.price}
                    </span>
                  </div>

                  {/* Centered product image */}
                  <div className="my-3 flex items-center justify-center relative z-10">
                    <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl overflow-hidden bg-white/90 p-1.5 shadow-[0_18px_36px_-10px_rgba(0,0,0,0.28)] transition-transform duration-500 group-hover:scale-105">
                      <OptimizedImage
                        src={product.image}
                        alt={product.name}
                        loading="eager"
                        fetchpriority={idx === 0 ? 'high' : undefined}
                        sizes="(max-width: 768px) 80vw, 240px"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Bottom label + white circular arrow */}
                  <div className="flex items-end justify-between gap-3 relative z-10">
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-white/85">{style.eyebrow}</span>
                      <h2 className="text-base sm:text-lg font-semibold text-white leading-snug line-clamp-2">
                        {product.name}
                      </h2>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-white text-[#111111] flex items-center justify-center shrink-0 shadow-md transition-transform duration-300 group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              );
            })
          ) : (
            HERO_CARD_THEMES.map((style, idx) => (
              <Link
                key={idx}
                to="/shop"
                className={`group relative ${style.gradient} rounded-2xl p-6 min-h-[280px] flex flex-col justify-between overflow-hidden`}
              >
                <span className="inline-flex self-start px-3 py-1 rounded-full bg-white/90 text-[#111111] text-xs font-semibold">
                  {style.badge || 'Curated Tier'}
                </span>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <span className="block text-xs text-white/85">{style.eyebrow}</span>
                    <span className="text-lg font-semibold text-white">DDMarket Box</span>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white text-[#111111] flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* ====================================================================
          2. TRUST BAR STRIP
      ==================================================================== */}
      <section className="border-y border-neutral-200/90 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-3 text-xs sm:text-[13px] font-medium text-neutral-600">
            {TRUST_STRIP.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center justify-center lg:justify-start gap-2 whitespace-nowrap">
                <Icon className="w-4 h-4 text-neutral-400 shrink-0" strokeWidth={1.75} />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ====================================================================
          3. SPLIT FEATURE SECTION ("Gift with a box made just for you")
      ==================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">

          {/* Left Visual with Floating Metric Card */}
          <div data-reveal className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden bg-[#F5F6F8] border border-neutral-200/80 aspect-[4/3] sm:aspect-[5/4] flex items-center justify-center">
              {showcaseProduct ? (
                <OptimizedImage
                  src={showcaseProduct.image}
                  alt={showcaseProduct.name}
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-neutral-400">
                  <Gift className="w-16 h-16" strokeWidth={1.4} />
                  <span className="text-sm font-medium">Custom Curated Mystery Box</span>
                </div>
              )}

              {/* Floating white metric widget (mirrors reference BMI floating card) */}
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-[290px] bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-neutral-200/90 shadow-[0_18px_40px_-12px_rgba(17,24,39,0.22)]">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <span>Surprise Rating</span>
                  <span className="inline-flex items-center gap-1 text-[#111111] font-bold">
                    {showcaseProduct?.rating || 4.9}
                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#111111] tracking-tight">
                    {showcaseProduct?.contents?.length ? `${showcaseProduct.contents.length}+ Items` : '16+ Items'}
                  </span>
                  <span className="text-xs text-neutral-500">curated inside</span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden="true">
                  <span className="h-1.5 rounded-full bg-[#6CA1DA]" />
                  <span className="h-1.5 rounded-full bg-[#689D66]" />
                  <span className="h-1.5 rounded-full bg-[#F5B17D]" />
                  <span className="h-1.5 rounded-full bg-[#E11D48]" />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] font-medium text-neutral-400">
                  <span>Mini</span>
                  <span>Standard</span>
                  <span>Collector</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Copy + 3 Green Checkmarks + Black Pill CTA */}
          <div data-reveal style={{ '--reveal-delay': '80ms' }} className="lg:col-span-6 space-y-6">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] leading-[1.12] text-[#111111]">
              Gift with a box<br />made just for you
            </h2>

            <ul className="space-y-3.5 text-sm sm:text-[15px] text-neutral-700">
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                <span>100% customizable themes, colors &amp; personal message</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                <span>Same transparent price, every box. No hidden fees</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                <span>Unlock a real Lucky Reward spin on every confirmed order</span>
              </li>
            </ul>

            <div className="pt-2">
              <Link
                to={customizeTarget ? `/customize/${customizeTarget._id}` : '/shop'}
                className="btn btn-primary h-12 px-7 text-sm font-medium"
              >
                <span>Customize Your Box</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          4. BENTO GRID SECTION ("Completely online on your schedule")
      ==================================================================== */}
      <section className="bg-[#F5F6F8] border-y border-neutral-200/80 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div data-reveal className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111111]">
              Completely online on your schedule
            </h2>
            <p className="mt-3 text-sm sm:text-base text-neutral-500">
              Every celebration is different, and so are our custom-curated DDMarket mystery boxes.
            </p>
          </div>

          {/* Top 2 Bento Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Bento Card */}
            <article data-reveal className="bg-white rounded-3xl border border-neutral-200/90 p-6 sm:p-8 flex flex-col justify-between text-center shadow-[var(--shadow-sm)]">
              <div>
                <h3 className="text-2xl font-medium tracking-tight text-[#111111]">
                  Curated by gift<br />specialists
                </h3>
                <p className="mt-2.5 text-sm text-neutral-500 max-w-sm mx-auto">
                  Handpicked chocolates, themed collectibles &amp; greeting cards tailored to your exact preferences.
                </p>
              </div>

              <div className="my-6 rounded-2xl bg-[#F5F6F8] border border-neutral-200/70 p-5 flex flex-col items-center justify-center gap-3 min-h-[168px]">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-neutral-200 shadow-sm text-xs font-medium text-neutral-800">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  <span>Verified Quality &amp; 100% Original Items</span>
                </div>
                <div className="w-full max-w-xs bg-white rounded-xl p-3 border border-neutral-200 text-left shadow-sm">
                  <span className="text-[11px] font-semibold text-[#6D7AB2] block">Custom Blueprint</span>
                  <p className="text-xs text-neutral-700 mt-0.5">"Packed with love for your birthday celebration!"</p>
                </div>
              </div>

              <div>
                <Link to="/shop" className="btn btn-primary h-11 px-6 text-sm font-medium">
                  <span>Explore All Boxes</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </article>

            {/* Right Bento Card */}
            <article data-reveal style={{ '--reveal-delay': '70ms' }} className="bg-white rounded-3xl border border-neutral-200/90 p-6 sm:p-8 flex flex-col justify-between text-center shadow-[var(--shadow-sm)]">
              <div>
                <h3 className="text-2xl font-medium tracking-tight text-[#111111]">
                  Track your surprise<br />at every step
                </h3>
                <p className="mt-2.5 text-sm text-neutral-500 max-w-sm mx-auto">
                  Real-time preparation timeline from order confirmation to doorstep delivery across India.
                </p>
              </div>

              <div className="my-6 rounded-2xl bg-[#F5F6F8] border border-neutral-200/70 p-5 flex flex-col items-center justify-center gap-3 min-h-[168px]">
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 w-full">
                  {[
                    { step: 'Confirmed', done: true },
                    { step: 'Packed', done: true },
                    { step: 'Shipped', done: true },
                    { step: 'Delivered', done: false },
                  ].map((item) => (
                    <div key={item.step} className="bg-white rounded-xl px-3 py-2.5 border border-neutral-200 text-center">
                      <span className={`w-2 h-2 rounded-full mx-auto mb-1.5 block ${item.done ? 'bg-[#16A34A]' : 'bg-neutral-300'}`} />
                      <span className="text-[11px] font-semibold text-neutral-800 whitespace-nowrap">{item.step}</span>
                    </div>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                  <Clock className="w-3.5 h-3.5" /> 3–5 business day pan-India dispatch
                </span>
              </div>

              <div>
                <Link to="/track" className="btn btn-primary h-11 px-6 text-sm font-medium">
                  <span>Track Your Order</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </article>
          </div>

          {/* Wide Bottom Bento Card */}
          <article data-reveal className="bg-white rounded-3xl border border-neutral-200/90 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-[var(--shadow-sm)]">
            <div className="lg:col-span-6 space-y-5">
              <h3 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#111111]">
                Designed for moments,<br />styled by you
              </h3>
              <ul className="space-y-3 text-sm text-neutral-600">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{themes.length > 0 ? `${themes.length}+ live box themes` : '11+ live box themes'} from Marvel &amp; Anime to Luxury</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>Instant Live Box Preview while choosing colors &amp; messages</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>Verified Cashfree online payment &amp; Lucky Reward spin</span>
                </li>
              </ul>
              <div className="pt-1">
                <Link
                  to={customizeTarget ? `/customize/${customizeTarget._id}` : '/shop'}
                  className="btn btn-primary h-11 px-6 text-sm font-medium"
                >
                  <span>Start Customizing</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#F5F6F8] rounded-2xl border border-neutral-200/70 p-5 sm:p-6 relative">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Available Box Themes</span>
                <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-white border border-neutral-200 text-[11px] font-semibold text-[#16A34A]">
                  100% Custom
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(themes.length > 0
                  ? themes
                  : [
                      { _id: '1', name: 'Marvel', accentColor: '#ef4444' },
                      { _id: '2', name: 'Anime', accentColor: '#8b5cf6' },
                      { _id: '3', name: 'Luxury', accentColor: '#d97706' },
                      { _id: '4', name: 'Nostalgia', accentColor: '#6D7AB2' },
                      { _id: '5', name: 'Cute', accentColor: '#06b6d4' },
                      { _id: '6', name: 'Gaming', accentColor: '#2563eb' },
                    ]
                ).map((theme) => (
                  <span key={theme._id} className="chip">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: theme.accentColor || '#6D7AB2' }}
                      aria-hidden="true"
                    />
                    <span>{theme.name}</span>
                  </span>
                ))}
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* ====================================================================
          5. LIVE SIGNATURE MYSTERY BOX COLLECTION (MongoDB Products)
      ==================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div data-reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="eyebrow mb-2">Featured Collection</p>
            <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#111111]">
              Our Signature Mystery Boxes
            </h2>
          </div>
          <Link to="/shop" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#111111] hover:text-[#6D7AB2] transition-colors">
            <span>View All Boxes</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <CardSkeleton /><CardSkeleton /><CardSkeleton />
          </div>
        ) : productsError ? (
          <div className="surface rounded-2xl p-8 text-center" role="alert">
            <p className="text-sm text-neutral-600">{productsError}</p>
            <button onClick={() => setReloadKey((key) => key + 1)} className="btn btn-secondary h-10 px-5 mt-4">
              <RotateCw className="w-4 h-4" strokeWidth={1.75} /> Retry
            </button>
          </div>
        ) : products.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product, idx) => (
                <div key={product._id} data-reveal style={{ '--reveal-delay': `${Math.min(idx, 5) * 60}ms` }} className="flex">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
            <div data-reveal className="mt-10 text-center">
              <Link to="/shop" className="btn btn-secondary h-12 px-7 w-full sm:w-auto">
                Browse Full Mystery Collection <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </>
        ) : (
          <p className="text-center text-sm text-neutral-500">No products are currently available.</p>
        )}
      </section>

      {/* ====================================================================
          6. INTERACTIVE BOX TIER FINDER (Echoes Bottom-Right Reference Card)
      ==================================================================== */}
      <section className="bg-[#F5F6F8] border-y border-neutral-200/80 py-14 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div data-reveal className="text-center max-w-xl mx-auto mb-8">
            <h2 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#111111]">
              Want to pick your perfect box?
            </h2>
            <p className="mt-2.5 text-sm text-neutral-500">
              Choose a budget tier to preview what fits your occasion best.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Tier selector card */}
            <div className="md:col-span-6 bg-white rounded-3xl border border-neutral-200/90 p-6 sm:p-8 flex flex-col justify-between shadow-[var(--shadow-sm)]">
              <div>
                <span className="text-xs font-semibold text-neutral-500">Selected Box Budget</span>
                <div className="mt-2 text-5xl font-bold tracking-tight text-[#111111] tabular-nums">
                  ₹{activeTier.price}
                </div>
                <p className="mt-2 text-sm text-neutral-500">{activeTier.desc}</p>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2">
                {BUDGET_TIERS.map((tier) => {
                  const active = tier.price === selectedTierPrice;
                  return (
                    <button
                      key={tier.price}
                      type="button"
                      onClick={() => setSelectedTierPrice(tier.price)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F5F6F8] text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      ₹{tier.price}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recommended Box Preview Card */}
            <div className="md:col-span-6 bg-white rounded-3xl border border-neutral-200/90 p-6 sm:p-8 flex flex-col justify-between shadow-[var(--shadow-sm)]">
              {matchingTierProduct ? (
                <>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#F5F6F8] border border-neutral-200 shrink-0">
                      <OptimizedImage
                        src={matchingTierProduct.image}
                        alt={matchingTierProduct.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <span className="badge badge-accent">{activeTier.tag}</span>
                      <h3 className="mt-1.5 text-lg font-semibold text-[#111111] truncate">{matchingTierProduct.name}</h3>
                      <p className="text-sm font-bold text-[#111111]">₹{matchingTierProduct.price}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-neutral-500 line-clamp-2">{matchingTierProduct.description}</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link to={`/product/${matchingTierProduct._id}`} className="btn btn-primary h-11 px-6 text-sm font-medium">
                      View This Box <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link to={`/customize/${matchingTierProduct._id}`} className="btn btn-secondary h-11 px-5 text-sm font-medium">
                      Customize
                    </Link>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-start justify-center h-full gap-4">
                  <Package className="w-8 h-8 text-neutral-400" />
                  <p className="text-sm text-neutral-600">Explore our full catalog of curated mystery boxes.</p>
                  <Link to="/shop" className="btn btn-primary h-11 px-6 text-sm font-medium">
                    Browse Boxes <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          7. REVIEWS + FAQ
      ==================================================================== */}
      {reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20">
          <div data-reveal className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="eyebrow mb-2">Verified Reviews</p>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#111111]">Loved by gift givers</h2>
            </div>
            <Link to="/reviews" className="text-sm font-semibold text-[#111111] hover:text-[#6D7AB2] inline-flex items-center gap-1">
              All reviews <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {reviews.map((rev) => {
              const reviewerName = rev.user?.name || 'Happy Customer';
              return (
                <article key={rev._id} className="bg-white rounded-2xl border border-neutral-200 p-6 flex flex-col justify-between gap-4 shadow-[var(--shadow-sm)]">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <TrustStars count={rev.rating || 5} />
                      {rev.isVerifiedPurchase && (
                        <span className="badge badge-success">Verified</span>
                      )}
                    </div>
                    <p className="text-sm text-neutral-700 leading-relaxed">"{rev.comment}"</p>
                  </div>
                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                    <span className="font-semibold text-[#111111]">{reviewerName}</span>
                    <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Clean Minimal FAQ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20">
        <div data-reveal className="text-center max-w-xl mx-auto mb-8">
          <p className="eyebrow mb-2">Questions</p>
          <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#111111]">Frequently asked questions</h2>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 divide-y divide-neutral-200">
          {HOME_FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q}>
                <h3>
                  <button
                    id={`home-faq-q-${idx}`}
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={`home-faq-a-${idx}`}
                    className="w-full px-5 py-4 sm:px-6 sm:py-5 text-left font-medium text-[#111111] text-sm sm:text-base flex justify-between items-center gap-4 hover:bg-neutral-50 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <span className="accordion-icon w-8 h-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-700 shrink-0" aria-hidden="true">
                      <Plus className="w-4 h-4" />
                    </span>
                  </button>
                </h3>
                <div
                  id={`home-faq-a-${idx}`}
                  role="region"
                  aria-labelledby={`home-faq-q-${idx}`}
                  className="accordion-panel"
                  data-open={isOpen}
                  inert={isOpen ? undefined : ''}
                >
                  <div>
                    <p className="px-5 sm:px-6 pb-5 -mt-1 text-sm text-neutral-600 leading-relaxed">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

    </div>
  );
};
