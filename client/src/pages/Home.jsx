import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Gift, Star, ArrowRight, Ticket, Truck, ShieldCheck, RotateCw } from 'lucide-react';
import API from '../services/api';
import { ProductCard } from '../components/product/ProductCard';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { OptimizedImage } from '../components/common/OptimizedImage';

const occasions = [
  '🎂 Birthday',
  '💍 Anniversary',
  '🤝 Friendship',
  '💖 Valentine\'s Day',
  '🙏 Thank You',
  '🎉 Congratulations',
  '🪔 Festivals',
  '🕹️ Nostalgia',
  '🌟 Self-Reward',
  '✨ Just Because'
];

const steps = [
  { title: 'Select & Customize Box', body: 'Pick your favorite mystery box tier or customize birthday details in seconds.' },
  { title: 'Instant Full Online Payment', body: 'Complete 100% full online payment for your item safely at checkout.' },
  { title: 'Express Dispatch & Delivery', body: 'Your surprise gift box is packed and delivered directly to your doorstep!' }
];

const SectionHeader = ({ eyebrow, title, action }) => (
  <div data-reveal className="flex items-end justify-between gap-6 mb-8">
    <div>
      <p className="eyebrow mb-2">{eyebrow}</p>
      <h2 className="text-2xl sm:text-3xl font-bold">{title}</h2>
    </div>
    {action}
  </div>
);

const FeaturedSkeleton = () => (
  <div className="surface rounded-3xl overflow-hidden grid sm:grid-cols-2" aria-label="Loading Marvel Edition">
    <div className="skeleton aspect-square sm:aspect-auto sm:min-h-[420px]" />
    <div className="p-6 lg:p-8 space-y-4">
      <div className="skeleton h-5 w-28 rounded-md" />
      <div className="skeleton h-9 w-3/4 rounded-lg" />
      <div className="skeleton h-4 w-1/3 rounded-md" />
      <div className="space-y-3 pt-2">
        <div className="skeleton h-4 w-full rounded-md" />
        <div className="skeleton h-4 w-5/6 rounded-md" />
        <div className="skeleton h-4 w-2/3 rounded-md" />
      </div>
      <div className="skeleton h-12 w-full rounded-xl mt-6" />
    </div>
  </div>
);

/* Hero product showcase, built from the live Marvel Edition product */
const FeaturedProduct = ({ product, savings }) => {
  const productUrl = `/product/${product._id}`;

  return (
    <article className="surface rounded-3xl overflow-hidden grid sm:grid-cols-2 shadow-[var(--shadow-lg)]">
      <Link to={productUrl} className="group product-media block aspect-square sm:aspect-auto sm:h-full" aria-label={`View ${product.name}`}>
        <OptimizedImage
          src={product.image}
          alt={product.name}
          loading="eager"
          fetchpriority="high"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 300px"
          className="w-full h-full object-cover"
        />
      </Link>

      <div className="p-6 lg:p-7 flex flex-col">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="badge badge-new uppercase">New Drop</span>
          {savings > 0 && <span className="badge badge-sale">Save {savings}%</span>}
        </div>

        <p className="eyebrow mt-5">Limited Edition</p>
        <h2 className="mt-1 text-3xl font-bold leading-tight">Marvel Edition</h2>
        <div className="mt-2 flex items-center gap-1.5 text-sm text-white/70">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          {product.rating || 4.9}
          <span className="text-white/40">({product.numReviews || 0} reviews)</span>
        </div>

        <ul className="mt-5 space-y-3 text-sm">
          <li className="flex items-start gap-3 text-white">
            <Ticket className="w-[18px] h-[18px] mt-px shrink-0 text-amber-400" strokeWidth={1.75} />
            <span className="font-medium">2 FREE Avengers: Doomsday movie tickets</span>
          </li>
          <li className="flex items-start gap-3 text-white/70">
            <Gift className="w-[18px] h-[18px] mt-px shrink-0 text-white/50" strokeWidth={1.75} />
            <span>₹500+ worth of Marvel goodies inside</span>
          </li>
          <li className="flex items-start gap-3 text-white/70">
            <Truck className="w-[18px] h-[18px] mt-px shrink-0 text-white/50" strokeWidth={1.75} />
            <span>{product.deliveryCharge === 0 ? 'Free delivery' : 'Fast delivery'} to your doorstep</span>
          </li>
        </ul>

        <div className="mt-auto pt-6">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white tracking-[-0.03em]">₹{product.price}</span>
            {product.originalPrice > product.price && (
              <span className="text-base text-white/40 line-through">₹{product.originalPrice}</span>
            )}
          </div>
          {product.stock > 0 && product.stock <= 50 && (
            <p className="mt-1 text-xs font-medium text-rose-300">Only {product.stock} left!</p>
          )}
          <Link to={productUrl} className="group btn btn-light w-full h-12 mt-4">
            Grab It Now
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};

export const Home = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setProductsError('');

    API.get('/products', { params: { limit: 3 }, signal: controller.signal })
      .then(({ data }) => setProducts(Array.isArray(data) ? data.slice(0, 3) : data.products || []))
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

  // Marvel Edition is the hero ad, so fetch it directly instead of hoping it is among the first products.
  const [marvelProduct, setMarvelProduct] = useState(null);
  const [marvelLoading, setMarvelLoading] = useState(true);
  const [marvelError, setMarvelError] = useState(false);
  const [marvelReloadKey, setMarvelReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setMarvelLoading(true);
    setMarvelError(false);
    API.get('/products', { params: { search: 'marvel', limit: 5 }, signal: controller.signal })
      .then(({ data }) => {
        const list = Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : [];
        setMarvelProduct(list.find((p) => /marvel/i.test(p.name || '')) || null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error('Marvel product request failed:', err);
        setMarvelError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setMarvelLoading(false);
      });
    return () => controller.abort();
  }, [marvelReloadKey]);

  const marvelSavings = marvelProduct?.originalPrice > marvelProduct?.price
    ? Math.round((1 - marvelProduct.price / marvelProduct.originalPrice) * 100)
    : 0;

  const nostalgiaBox = products.find((p) => p.price === 499) || products[0];
  const diwaliProduct = products.find((product) =>
    /diwali/i.test([product.name, product.tagline, product.tag].filter(Boolean).join(' '))
  );
  const diwaliCampaignActive =
    Date.now() >= Date.parse('2026-10-29T00:00:00+05:30') &&
    Date.now() < Date.parse('2026-11-09T00:00:00+05:30');
  return (
    <div className="pb-4">

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">

          <div className="lg:col-span-6 text-center lg:text-left">
            <div data-reveal className="inline-flex items-center gap-2.5">
              <img
                src="/logo-96.webp"
                alt="DD Mystery Box Official Logo"
                width="32"
                height="32"
                className="hidden sm:block w-8 h-8 rounded-full object-cover ring-1 ring-white/10"
                onError={(e) => { e.currentTarget.src = '/logo-96.png'; }}
              />
              <span className="eyebrow text-white/60">DD MYSTERY BOX · The Surprise Box for Every Moment</span>
            </div>

            <h1 data-reveal style={{ '--reveal-delay': '60ms' }} className="mt-6 text-[2.5rem] sm:text-6xl lg:text-[3.6rem] xl:text-[4rem] font-bold leading-[1.03] tracking-[-0.04em]">
              Not Just a Gift.
              <span className="block text-white/55">A Mystery Waiting to Be Yours!</span>
            </h1>

            <p data-reveal style={{ '--reveal-delay': '120ms' }} className="mt-6 text-base lg:text-lg text-white/60 leading-relaxed max-w-xl mx-auto lg:mx-0">
              From birthdays and anniversaries to friendship, celebrations, nostalgia, thank-you moments, or simply 'just because' — choose a mystery box made to turn ordinary moments into unforgettable surprises.
            </p>

            <div data-reveal style={{ '--reveal-delay': '180ms' }} className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
              <Link to="/shop" className="group btn btn-primary h-12 px-7 text-[15px]">
                Shop Now
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
              <Link
                to={nostalgiaBox ? `/customize/${nostalgiaBox._id}` : '/shop'}
                className="btn btn-secondary h-12 px-7 text-[15px]"
              >
                <Sparkles className="w-4 h-4" strokeWidth={1.75} /> Customize Surprise
              </Link>
            </div>

            {/* Trust */}
            <dl data-reveal style={{ '--reveal-delay': '240ms' }} className="mt-10 grid grid-cols-3 max-w-lg mx-auto lg:mx-0 divide-x divide-white/[0.08] border-y border-white/[0.08] py-4">
              <div className="px-2 sm:px-4 first:pl-0">
                <dt className="sr-only">Happy Surprises</dt>
                <dd className="text-base sm:text-xl font-bold text-white tracking-[-0.02em] whitespace-nowrap">10,000+</dd>
                <dd className="text-xs text-white/45 mt-0.5">Happy Surprises</dd>
              </div>
              <div className="px-2 sm:px-4">
                <dt className="sr-only">Customer Rating</dt>
                <dd className="text-base sm:text-xl font-bold text-white tracking-[-0.02em] whitespace-nowrap">4.9 ★</dd>
                <dd className="text-xs text-white/45 mt-0.5">Customer Rating</dd>
              </div>
              <div className="px-2 sm:px-4">
                <dt className="sr-only">Full Payment</dt>
                <dd className="text-base sm:text-xl font-bold text-white tracking-[-0.02em] whitespace-nowrap">Full Payment</dd>
                <dd className="text-xs text-white/45 mt-0.5">100% Safe & Instant</dd>
              </div>
            </dl>
          </div>

          {/* Product showcase */}
          <div data-reveal style={{ '--reveal-delay': '120ms' }} className="lg:col-span-6">
            {diwaliCampaignActive ? (
              <div className="diwali-ad surface min-h-[390px] rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-between overflow-hidden">
                <div className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />
                <div className="absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-rose-500/20 blur-3xl" />
                <div className="relative z-10 w-full text-center">
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-black/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                    <Sparkles className="h-4 w-4" /> Diwali Week · Limited Edition
                  </span>
                  <h2 className="mt-4 text-2xl sm:text-3xl font-black font-display text-white">
                    {diwaliProduct?.name ? diwaliProduct.name.replace(/eddition/gi, 'Edition') : 'Diwali Edition Mystery Box'}
                  </h2>
                  <p className="mt-2 text-sm text-amber-100/80">Celebrate the season with a sky full of sparkle.</p>
                </div>

                <div className="diwali-stage relative z-10 my-2 flex h-48 w-full items-center justify-center" role="img" aria-label="Colorful Diwali fireworks launch and burst into sparkling lights across a night sky">
                  <div className="diwali-rocket diwali-rocket-one" aria-hidden="true" />
                  <div className="diwali-rocket diwali-rocket-two" aria-hidden="true" />
                  <div className="diwali-rocket diwali-rocket-three" aria-hidden="true" />
                  <div className="diwali-firework diwali-firework-one" aria-hidden="true" />
                  <div className="diwali-firework diwali-firework-two" aria-hidden="true" />
                  <div className="diwali-firework diwali-firework-three" aria-hidden="true" />
                  <div className="diwali-firework diwali-firework-four" aria-hidden="true" />
                  <div className="diwali-sparkler diwali-sparkler-left" aria-hidden="true" />
                  <div className="diwali-sparkler diwali-sparkler-right" aria-hidden="true" />
                  <div className="diwali-ground-glow" aria-hidden="true" />
                  <div className="diwali-skyline" aria-hidden="true">🪔　✨　🪔</div>
                  <div className="diwali-caption" aria-hidden="true">HAPPY DIWALI</div>
                </div>

                <div className="relative z-10 flex w-full flex-col items-center gap-3 text-center">
                  <p className="text-sm font-bold text-amber-100">
                    {diwaliProduct?.price ? `Diwali surprise box · ₹${diwaliProduct.price}` : 'A festive surprise, made to delight'}
                  </p>
                  <Link
                    to={diwaliProduct ? `/product/${diwaliProduct._id}` : '/shop'}
                    className="btn btn-light w-full px-6 py-3.5 text-sm font-bold tracking-wide"
                  >
                    <Gift className="h-4 w-4" /> Open Your Surprise · Order Now <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ) : marvelLoading ? (
              <FeaturedSkeleton />
            ) : marvelProduct ? (
              <FeaturedProduct product={marvelProduct} savings={marvelSavings} />
            ) : marvelError ? (
              <div className="surface rounded-3xl p-10 text-center" role="alert">
                <p className="text-xl font-semibold text-white">Marvel Edition</p>
                <p className="mt-2 text-sm text-white/55">We couldn't load this drop right now. Check your connection and try again.</p>
                <button
                  type="button"
                  onClick={() => setMarvelReloadKey((key) => key + 1)}
                  className="btn btn-secondary h-10 px-5 mt-5"
                >
                  <RotateCw className="w-4 h-4" strokeWidth={1.75} /> Retry
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Occasions */}
      <section className="border-y border-white/[0.06] bg-white/[0.015]">
        <div data-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
          <div className="shrink-0">
            <p className="eyebrow">Surprise Someone For:</p>
            <p className="mt-1 text-sm text-white/70">🎁 One Box. Endless Reasons to Surprise.</p>
          </div>
          <ul className="chip-row -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap" aria-label="Occasions">
            {occasions.map((occasion) => (
              <li key={occasion} className="chip pointer-events-none">{occasion}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Featured Mystery Boxes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <SectionHeader
          eyebrow="Featured Products"
          title="Our Signature Mystery Boxes"
          action={
            <Link to="/shop" className="group hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-white transition-colors">
              View All Boxes <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          }
        />

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
            <CardSkeleton /><CardSkeleton /><CardSkeleton />
          </div>
        ) : productsError ? (
          <div className="surface rounded-2xl p-8 text-center" role="alert">
            <p className="text-sm text-white/70">{productsError}</p>
            <button onClick={() => setReloadKey((key) => key + 1)} className="btn btn-secondary h-10 px-5 mt-4">
              <RotateCw className="w-4 h-4" strokeWidth={1.75} /> Retry
            </button>
          </div>
        ) : products.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
              {products.map((product, idx) => (
                <div key={product._id} data-reveal style={{ '--reveal-delay': `${idx * 80}ms` }} className="flex">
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
          <p className="text-center text-sm text-white/50">No products are currently available.</p>
        )}
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <div data-reveal className="max-w-2xl mb-8">
          <p className="eyebrow mb-2">Secure &amp; Fast Process</p>
          <h2 className="text-2xl sm:text-3xl font-bold">How Full Online Payment Works</h2>
          <p className="mt-3 text-white/55">
            Simple 3-step checkout. Complete full online payment securely and get fast dispatch of your mystery surprise box!
          </p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
          {steps.map((step, idx) => (
            <li
              key={step.title}
              data-reveal
              style={{ '--reveal-delay': `${idx * 80}ms` }}
              className="surface rounded-2xl p-6"
            >
              <span className="inline-flex w-8 h-8 items-center justify-center rounded-full border border-white/15 text-sm font-semibold text-white">
                {idx + 1}
              </span>
              <h3 className="mt-5 text-base font-semibold">{step.title}</h3>
              <p className="mt-1.5 text-sm text-white/55 leading-relaxed">{step.body}</p>
            </li>
          ))}
        </ol>

        <div data-reveal className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/50">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="w-4 h-4" strokeWidth={1.75} /> Secure checkout with Cashfree</span>
          <span className="inline-flex items-center gap-2"><Truck className="w-4 h-4" strokeWidth={1.75} /> Delivery across India</span>
        </div>
      </section>

    </div>
  );
};
