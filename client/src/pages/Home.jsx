import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Gift,
  Star,
  ArrowRight,
  ChevronRight,
  Ticket,
  Truck,
  ShieldCheck,
  RotateCw,
  Crown,
  Snowflake,
  Clock,
  Tag,
  Award,
  Plus,
  HelpCircle,
  CheckCircle2,
  Flame
} from 'lucide-react';
import API from '../services/api';
import { ProductCard } from '../components/product/ProductCard';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { OptimizedImage } from '../components/common/OptimizedImage';
import { SnowfallCanvas } from '../components/christmas/SnowfallCanvas';
import { ChristmasLights } from '../components/christmas/ChristmasLights';
import { WinterCountdown } from '../components/christmas/WinterCountdown';

const heroHighlights = [
  {
    title: 'Christmas Mystery Rewards',
    subtitle: 'Win cashback & gift cards!',
    icon: Gift,
    accent: 'from-[#E50925] to-[#FF5B6E]',
    href: '#special-rewards'
  },
  {
    title: 'Exclusive Winter Gifts',
    subtitle: 'Curated festive treasures',
    icon: Snowflake,
    accent: 'from-[#153C75] to-[#9CEBFF]',
    href: '#collection'
  },
  {
    title: 'Limited Time Surprises',
    subtitle: "Don't miss holiday drops!",
    icon: Clock,
    accent: 'from-[#FFC857] to-[#E59B1B]',
    href: '#event-features'
  },
  {
    title: 'Special Christmas Offers',
    subtitle: 'Save big + Lucky Spin!',
    icon: Crown,
    accent: 'from-[#FFC857] to-[#E50925]',
    href: '#collection'
  }
];

const eventFeatures = [
  {
    badge: 'Lucky Wheel',
    title: 'Christmas Mystery Rewards',
    body: 'Every confirmed online order unlocks our real Lucky Reward Wheel — win up to ₹1,000 Mega Gift Cards, ₹500 cashback, or free personalized keychains.',
    icon: Award,
    iconBg: 'from-[#FFC857] to-[#E59B1B]',
    iconColor: 'text-[#07152F]',
    highlight: 'Up to ₹1,000 Value'
  },
  {
    badge: 'Handpicked',
    title: 'Exclusive Winter Gifts',
    body: 'Discover curated chocolates, retro 90s collectibles, anime & superhero merch, custom greeting cards, and keepsakes wrapped for the holiday season.',
    icon: Gift,
    iconBg: 'from-[#E50925] to-[#B8071E]',
    iconColor: 'text-white',
    highlight: '100% Customizable'
  },
  {
    badge: 'Festive Drop',
    title: 'Limited Time Surprises',
    body: 'From Marvel Edition drops to Winter Mystery Tiers, grab seasonal editions with live MongoDB inventory before the countdown hits zero.',
    icon: Flame,
    iconBg: 'from-[#9CEBFF] to-[#153C75]',
    iconColor: 'text-[#07152F]',
    highlight: 'Limited Stock'
  },
  {
    badge: 'Winter Deals',
    title: 'Special Christmas Offers',
    body: 'Enjoy festive bundle savings, free delivery above ₹199, and 100% secure instant Cashfree checkout across UPI, cards & net banking.',
    icon: Tag,
    iconBg: 'from-[#34D399] to-[#059669]',
    iconColor: 'text-[#07152F]',
    highlight: 'Free Delivery ₹199+'
  }
];

const rewardPoolPreview = [
  { title: '₹1,000 Mega Gift Card', code: 'MEGA1000', tag: 'Grand Prize', tone: 'from-[#FFC857]/25 to-[#E50925]/20 border-[#FFC857]/45 text-[#FFC857]' },
  { title: '₹500 Cashback Voucher', code: 'REWARD500', tag: 'Cashback', tone: 'from-[#9CEBFF]/20 to-[#153C75]/35 border-[#9CEBFF]/40 text-[#9CEBFF]' },
  { title: '20% OFF Next Surprise', code: 'LUCKY20', tag: 'Festive Code', tone: 'from-[#E50925]/25 to-[#153C75]/30 border-[#E50925]/45 text-rose-200' },
  { title: 'Free Personalized Keychain', code: 'FREEKEYCHAIN', tag: 'Bonus Gift', tone: 'from-emerald-500/20 to-[#153C75]/30 border-emerald-400/40 text-emerald-300' },
];

const steps = [
  {
    num: '01',
    title: 'Pick & Personalize Your Box',
    body: 'Choose your mystery box tier or variant, then add recipient name, favorite theme, color glow, and a heartfelt Christmas or birthday note.'
  },
  {
    num: '02',
    title: 'Safe Cashfree Online Payment',
    body: 'Complete 100% verified online payment safely via UPI, Cards, or Net Banking powered by Cashfree Payment Gateway.'
  },
  {
    num: '03',
    title: 'Express Dispatch & Lucky Spin',
    body: 'Track your box live to the doorstep and spin the real Lucky Reward Wheel right on your Order Confirmation page!'
  }
];

const homeFaqs = [
  {
    q: 'What is inside a DD Mystery Box during the Christmas Event?',
    a: 'Every box is custom-curated based on your chosen tier and theme — packed with brand chocolates, collectibles, retro toys, custom-printed greeting cards, stickers, and a chance to spin the Lucky Reward Wheel.'
  },
  {
    q: 'Can I customize the box for Christmas, Birthdays, or Anniversaries?',
    a: 'Yes! Use our Live Box Customizer to set the recipient name, celebration date, favorite color, theme (Marvel, Anime, Luxury, Cute, Nostalgia & more), and personal gift message.'
  },
  {
    q: 'How does the Lucky Reward Wheel work?',
    a: 'Once your Cashfree payment is confirmed, your Order Success page automatically unlocks a real server-verified Lucky Reward spin where you can win gift cards, cashback vouchers, free keychains, or 20% OFF coupons.'
  },
  {
    q: 'How fast is delivery across India?',
    a: 'Standard delivery takes 3 to 5 business days across India with protective festive packaging and live order tracking from confirmation to doorstep.'
  }
];

const SectionHeader = ({ eyebrow, title, subtitle, action }) => (
  <div data-reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 lg:mb-10">
    <div>
      <p className="eyebrow inline-flex items-center gap-1.5 mb-2">
        <Snowflake className="w-3.5 h-3.5" /> {eyebrow}
      </p>
      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
        {title}
      </h2>
      {subtitle && <p className="mt-2 text-sm sm:text-base text-[#EAF8FF]/70 max-w-2xl">{subtitle}</p>}
    </div>
    {action}
  </div>
);

const FeaturedSkeleton = () => (
  <div className="frost-card rounded-3xl overflow-hidden grid md:grid-cols-2" aria-label="Loading Featured Drop">
    <div className="skeleton aspect-square md:aspect-auto md:min-h-[380px]" />
    <div className="p-6 lg:p-8 space-y-4">
      <div className="skeleton h-5 w-28 rounded-full" />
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

const FeaturedProduct = ({ product, savings }) => {
  const productUrl = `/product/${product._id}`;

  return (
    <article className="frost-card rounded-3xl overflow-hidden grid md:grid-cols-12 shadow-[var(--shadow-lg)]">
      <Link
        to={productUrl}
        className="group product-media block md:col-span-6 aspect-square md:aspect-auto md:min-h-[400px]"
        aria-label={`View ${product.name}`}
      >
        <OptimizedImage
          src={product.image}
          alt={product.name}
          loading="eager"
          fetchpriority="high"
          sizes="(max-width: 768px) 100vw, 50vw"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07152F]/70 via-transparent to-transparent pointer-events-none" />
      </Link>

      <div className="md:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-new uppercase">Holiday Drop</span>
            {savings > 0 && <span className="badge badge-sale">Save {savings}%</span>}
            <span className="badge badge-accent">Limited Edition</span>
          </div>

          <p className="eyebrow mt-5">Featured Collector Box</p>
          <h3 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
            {product.name}
          </h3>
          <div className="mt-2.5 flex items-center gap-2 text-sm text-[#EAF8FF]/80">
            <Star className="h-4 w-4 fill-[#FFC857] text-[#FFC857]" />
            <span className="font-bold text-white">{product.rating || 4.9}</span>
            <span className="text-white/50">({product.numReviews || 0} reviews)</span>
          </div>

          <ul className="mt-6 space-y-3 text-sm">
            <li className="flex items-start gap-3 text-white">
              <Ticket className="w-[18px] h-[18px] mt-0.5 shrink-0 text-[#FFC857]" strokeWidth={1.9} />
              <span className="font-medium">2 FREE Avengers: Doomsday movie tickets</span>
            </li>
            <li className="flex items-start gap-3 text-[#EAF8FF]/80">
              <Gift className="w-[18px] h-[18px] mt-0.5 shrink-0 text-[#9CEBFF]" strokeWidth={1.8} />
              <span>₹500+ worth of curated Marvel goodies inside</span>
            </li>
            <li className="flex items-start gap-3 text-[#EAF8FF]/80">
              <Truck className="w-[18px] h-[18px] mt-0.5 shrink-0 text-[#9CEBFF]" strokeWidth={1.8} />
              <span>{product.deliveryCharge === 0 ? 'Free winter express delivery' : 'Fast delivery'} across India</span>
            </li>
          </ul>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10">
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-3xl sm:text-4xl font-black text-white tracking-tight">₹{product.price}</span>
              {product.originalPrice > product.price && (
                <span className="text-base text-white/45 line-through">₹{product.originalPrice}</span>
              )}
            </div>
            {product.stock > 0 && product.stock <= 50 && (
              <span className="text-xs font-bold text-[#FFC857] px-2.5 py-1 rounded-full bg-[#FFC857]/15 border border-[#FFC857]/30">
                Only {product.stock} left!
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link to={productUrl} className="group btn btn-christmas h-12 px-6 text-sm font-extrabold">
              Grab It Now
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link to={`/customize/${product._id}`} className="btn btn-secondary h-12 px-5 text-sm">
              <Sparkles className="w-4 h-4 text-[#FFC857]" /> Customize Box
            </Link>
          </div>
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

  const [marvelProduct, setMarvelProduct] = useState(null);
  const [marvelLoading, setMarvelLoading] = useState(true);
  const [marvelError, setMarvelError] = useState(false);
  const [marvelReloadKey, setMarvelReloadKey] = useState(0);

  const [themes, setThemes] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [openFaq, setOpenFaq] = useState(0);

  // Subtle GPU 3D parallax state for hero centerpiece & background
  const heroRef = useRef(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch) return undefined;

    let rafId = 0;
    const handleMove = (e) => {
      const el = heroRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        setParallax({ x: nx, y: ny });
      });
    };

    const handleLeave = () => {
      window.cancelAnimationFrame(rafId);
      setParallax({ x: 0, y: 0 });
    };

    const el = heroRef.current;
    if (!el) return undefined;
    el.addEventListener('mousemove', handleMove, { passive: true });
    el.addEventListener('mouseleave', handleLeave);
    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('mousemove', handleMove);
      el.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setProductsError('');

    API.get('/products', { params: { limit: 6 }, signal: controller.signal })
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

  useEffect(() => {
    const controller = new AbortController();
    API.get('/themes', { signal: controller.signal })
      .then(({ data }) => setThemes(Array.isArray(data) ? data : []))
      .catch(() => {});

    API.get('/reviews', { signal: controller.signal })
      .then(({ data }) => setReviews(Array.isArray(data) ? data.slice(0, 3) : []))
      .catch(() => {});

    return () => controller.abort();
  }, []);

  const marvelSavings = marvelProduct?.originalPrice > marvelProduct?.price
    ? Math.round((1 - marvelProduct.price / marvelProduct.originalPrice) * 100)
    : 0;

  const primaryBox = products.find((p) => p.price === 499) || products[0];

  return (
    <div className="pb-6">

      {/* ====================================================================
          1. CINEMATIC WINTER CHRISTMAS HERO
      ==================================================================== */}
      <section
        ref={heroRef}
        className="relative overflow-hidden bg-[#07152F] border-b border-[#9CEBFF]/20"
      >
        {/* Background Winter Village Scene with subtle 3D parallax */}
        <div
          className="absolute inset-0 pointer-events-none transition-transform duration-300 ease-out"
          style={{
            transform: `translate3d(${parallax.x * -10}px, ${parallax.y * -6}px, 0) scale(1.04)`
          }}
          aria-hidden="true"
        >
          <picture>
            <source srcSet="/christmas/winter-village-bg.webp" type="image/webp" />
            <img
              src="/christmas/winter-village-bg.jpg"
              alt=""
              className="w-full h-full object-cover object-center opacity-75"
              fetchpriority="high"
            />
          </picture>
          {/* Cinematic midnight-navy directional vignette for crisp typography */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(7,21,47,0.92) 0%, rgba(7,21,47,0.72) 44%, rgba(7,21,47,0.34) 76%, rgba(7,21,47,0.68) 100%), linear-gradient(180deg, rgba(7,21,47,0.45) 0%, transparent 32%, rgba(7,21,47,0.88) 100%)'
            }}
          />
        </div>

        {/* Animated Snowfall across entire hero */}
        <div className="absolute inset-0 z-[2] pointer-events-none">
          <SnowfallCanvas density={78} />
        </div>

        {/* Glowing Christmas Lights */}
        <ChristmasLights className="relative z-[3]" />

        {/* Main Hero Content */}
        <div className="relative z-[4] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 sm:pt-8 lg:pt-10 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">

            {/* Left Column: Festive Title, Countdown, CTAs */}
            <div className="lg:col-span-6 text-center lg:text-left">
              {/* Red Ribbon Winter Event Banner */}
              <div data-reveal className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#E50925] via-[#C80720] to-[#9E0518] border border-[#FFC857]/60 shadow-[0_10px_28px_-6px_rgba(229,9,37,0.7)]">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#FFC857] text-[#07152F] text-xs font-black">
                  ❄
                </span>
                <span className="font-festive text-xs sm:text-sm font-bold tracking-wide text-white">
                  Winter Event · Official Christmas Drop
                </span>
                <span className="w-2 h-2 rounded-full bg-[#FFC857] animate-pulse" aria-hidden="true" />
              </div>

              {/* Hero Heading */}
              <h1 data-reveal style={{ '--reveal-delay': '60ms' }} className="mt-5 tracking-tight leading-[0.98]">
                <span className="block font-display font-black uppercase text-[2.35rem] sm:text-5xl lg:text-[3.55rem] xl:text-[4.15rem] christmas-title-white">
                  DD MYSTERY
                </span>
                <span className="block font-festive font-bold text-[2.2rem] sm:text-5xl lg:text-[3.3rem] xl:text-[3.85rem] christmas-title-gold mt-1">
                  CHRISTMAS EVENT
                </span>
              </h1>

              {/* Subtitle */}
              <p data-reveal style={{ '--reveal-delay': '110ms' }} className="mt-4 text-base sm:text-lg lg:text-xl font-semibold text-[#EAF8FF] max-w-xl mx-auto lg:mx-0">
                Unwrap the Magic. Discover the Surprise!{' '}
                <span className="text-[#FFC857]">🎄</span>
              </p>
              <p data-reveal style={{ '--reveal-delay': '140ms' }} className="mt-2 text-sm text-[#9CEBFF]/80 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                Curated winter &amp; birthday mystery boxes packed with chocolates, collectibles, custom themes, and real Lucky Rewards.
              </p>

              {/* Live Event Countdown */}
              <div data-reveal style={{ '--reveal-delay': '170ms' }} className="mt-6 flex justify-center lg:justify-start">
                <WinterCountdown />
              </div>

              {/* Red & Gold Primary CTA + Customize Button */}
              <div data-reveal style={{ '--reveal-delay': '210ms' }} className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5">
                <Link
                  to="/shop"
                  className="group relative btn btn-christmas h-14 px-8 text-base font-extrabold tracking-wide"
                >
                  <Gift className="w-5 h-5 text-[#FFC857]" strokeWidth={2.2} />
                  <span>Get Your Mystery Box</span>
                  <ChevronRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>

                <Link
                  to={primaryBox ? `/customize/${primaryBox._id}` : '/shop'}
                  className="btn btn-secondary h-14 px-6 text-sm sm:text-[15px] rounded-full"
                >
                  <Sparkles className="w-4 h-4 text-[#9CEBFF]" />
                  <span>Customize Surprise</span>
                </Link>
              </div>

              {/* Compact Trust Strip */}
              <dl data-reveal style={{ '--reveal-delay': '250ms' }} className="mt-8 grid grid-cols-3 max-w-lg mx-auto lg:mx-0 divide-x divide-[#9CEBFF]/20 rounded-2xl bg-[#07152F]/65 backdrop-blur-md border border-[#9CEBFF]/15 py-3.5 px-2">
                <div className="px-2 sm:px-4 text-center lg:text-left">
                  <dt className="sr-only">Happy Surprises</dt>
                  <dd className="font-display text-base sm:text-xl font-extrabold text-white">10,000+</dd>
                  <dd className="text-[11px] text-[#9CEBFF]/75 mt-0.5">Happy Surprises</dd>
                </div>
                <div className="px-2 sm:px-4 text-center lg:text-left">
                  <dt className="sr-only">Customer Rating</dt>
                  <dd className="font-display text-base sm:text-xl font-extrabold text-[#FFC857]">4.9 ★</dd>
                  <dd className="text-[11px] text-[#9CEBFF]/75 mt-0.5">Verified Rating</dd>
                </div>
                <div className="px-2 sm:px-4 text-center lg:text-left">
                  <dt className="sr-only">Safe Checkout</dt>
                  <dd className="font-display text-base sm:text-xl font-extrabold text-white">Cashfree</dd>
                  <dd className="text-[11px] text-[#9CEBFF]/75 mt-0.5">100% Safe Online</dd>
                </div>
              </dl>
            </div>

            {/* Right Column: 3D Santa Claus & Glowing Christmas Mystery Box Centerpiece */}
            <div className="lg:col-span-6 relative flex flex-col items-center justify-center pt-2 lg:pt-0">
              <div
                className="relative w-full max-w-[480px] sm:max-w-[530px] aspect-square flex items-center justify-center transition-transform duration-300 ease-out"
                style={{
                  transform: `translate3d(${parallax.x * 14}px, ${parallax.y * 10}px, 0)`
                }}
              >
                {/* Glowing Golden & Ice Aura behind Mystery Box */}
                <div
                  className="absolute inset-8 rounded-full blur-3xl opacity-75 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,200,87,0.42) 0%, rgba(229,9,37,0.28) 42%, rgba(156,235,255,0.18) 72%, transparent 100%)'
                  }}
                  aria-hidden="true"
                />

                {/* Orbiting Magic Ring */}
                <div
                  className="absolute inset-6 sm:inset-10 rounded-full border border-dashed border-[#FFC857]/35 animate-magic-orbit pointer-events-none"
                  aria-hidden="true"
                >
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#FFC857] shadow-[0_0_16px_#FFC857]" />
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#9CEBFF] shadow-[0_0_14px_#9CEBFF]" />
                </div>

                {/* Floating Decorative Gift Badges */}
                <div
                  className="hidden sm:flex absolute top-6 left-4 z-20 items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#0B1E42]/85 backdrop-blur-md border border-[#FFC857]/45 shadow-xl animate-gift-bob"
                  aria-hidden="true"
                >
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#FFC857] to-[#E59B1B] text-[#07152F] flex items-center justify-center font-bold">
                    🎁
                  </span>
                  <div className="text-left leading-tight">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9CEBFF]">Bonus Spin</span>
                    <span className="block text-xs font-extrabold text-white">Up to ₹1,000</span>
                  </div>
                </div>

                <div
                  className="hidden sm:flex absolute top-14 right-2 z-20 items-center gap-2 px-3 py-1.5 rounded-full bg-[#E50925]/90 border border-[#FFC857]/60 shadow-xl animate-gift-bob-alt"
                  aria-hidden="true"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FFC857]" />
                  <span className="text-xs font-extrabold text-white">Mystery Inside!</span>
                </div>

                {/* Main 3D Santa & Glowing Mystery Box Illustration */}
                <picture className="relative z-10 w-full h-full flex items-center justify-center animate-float-slow">
                  <source srcSet="/christmas/santa-mystery-box.webp" type="image/webp" />
                  <img
                    src="/christmas/santa-mystery-box.png"
                    alt="Santa Claus in sunglasses giving a thumbs-up beside a glowing red and gold 3D Christmas Mystery Box"
                    className="w-full h-full object-contain drop-shadow-[0_24px_40px_rgba(0,0,0,0.65)]"
                    fetchpriority="high"
                  />
                </picture>

                {/* Rustic Holiday Sign Card (Bottom Right) */}
                <div className="hidden md:block absolute -bottom-1 right-2 z-20 px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#6B3E26] to-[#4A2816] border-2 border-[#FFC857]/55 shadow-2xl rotate-[2deg]">
                  <p className="font-festive text-xs text-[#FFF4D6] leading-snug text-center">
                    Your Birthday.<br />
                    Your Theme.<br />
                    <span className="text-[#FFC857] font-bold">Your Surprise!</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Hero Bottom Event Highlights Bar */}
          <div className="mt-8 lg:mt-10 relative">
            <div className="flex justify-center -mb-3.5 relative z-10">
              <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-gradient-to-r from-[#153C75] via-[#1C4E96] to-[#153C75] border border-[#9CEBFF]/45 text-xs sm:text-sm font-extrabold text-white shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
                <Snowflake className="w-3.5 h-3.5 text-[#9CEBFF]" />
                <span>Event Highlights</span>
                <Snowflake className="w-3.5 h-3.5 text-[#9CEBFF]" />
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-6 pb-4 px-3 sm:px-4 rounded-3xl bg-[#0B1E42]/75 backdrop-blur-xl border border-[#9CEBFF]/25 shadow-[0_20px_50px_-15px_rgba(2,8,22,0.9)]">
              {heroHighlights.map(({ title, subtitle, icon: Icon, accent, href }) => (
                <a
                  key={title}
                  href={href}
                  className="group flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#07152F]/60 border border-white/10 hover:border-[#FFC857]/55 hover:bg-[#153C75]/45 transition-all duration-300"
                >
                  <span className={`w-11 h-11 rounded-xl bg-gradient-to-br ${accent} flex items-center justify-center text-white shrink-0 shadow-lg group-hover:scale-105 transition-transform`}>
                    <Icon className="w-5 h-5" strokeWidth={2.1} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-white leading-tight truncate">{title}</h2>
                    <p className="text-xs text-[#9CEBFF]/80 mt-0.5 truncate">{subtitle}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          2. EVENT FEATURES (4 PREMIUM ANIMATED CARDS)
      ==================================================================== */}
      <section id="event-features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <SectionHeader
          eyebrow="Winter Event Perks"
          title="Unwrap Extraordinary Christmas Magic"
          subtitle="Four reasons our Winter Christmas Mystery Event is packed with unforgettable surprises, collectibles, and real rewards."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
          {eventFeatures.map(({ badge, title, body, icon: Icon, iconBg, iconColor, highlight }, idx) => (
            <article
              key={title}
              data-reveal
              style={{ '--reveal-delay': `${idx * 75}ms` }}
              className="frost-card rounded-2xl p-6 flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-5">
                  <span className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${iconBg} ${iconColor} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className="w-6 h-6" strokeWidth={2} />
                  </span>
                  <span className="badge badge-accent">{badge}</span>
                </div>

                <h3 className="font-display text-lg font-extrabold text-white group-hover:text-[#FFC857] transition-colors">
                  {title}
                </h3>
                <p className="mt-2.5 text-sm text-[#EAF8FF]/70 leading-relaxed">
                  {body}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-xs font-bold">
                <span className="text-[#FFC857]">{highlight}</span>
                <Link to="/shop" className="inline-flex items-center gap-1 text-[#9CEBFF] hover:text-white transition-colors">
                  Explore <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ====================================================================
          3. CHRISTMAS EVENT HIGHLIGHTS (LIVE FEATURED DROP + THEMES)
      ==================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <SectionHeader
          eyebrow="Christmas Event Highlights"
          title="Featured Collector Spotlight"
          action={
            <Link to="/shop" className="group inline-flex items-center gap-1.5 text-sm font-bold text-[#FFC857] hover:text-white transition-colors">
              See All Drops <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          }
        />

        {marvelLoading ? (
          <FeaturedSkeleton />
        ) : marvelProduct ? (
          <FeaturedProduct product={marvelProduct} savings={marvelSavings} />
        ) : marvelError ? (
          <div className="frost-card rounded-3xl p-10 text-center" role="alert">
            <p className="text-xl font-bold text-white">Featured Collector Edition</p>
            <p className="mt-2 text-sm text-[#EAF8FF]/70">We couldn't load this drop right now. Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => setMarvelReloadKey((key) => key + 1)}
              className="btn btn-secondary h-10 px-5 mt-5"
            >
              <RotateCw className="w-4 h-4" strokeWidth={1.75} /> Retry
            </button>
          </div>
        ) : null}

        {/* Live Themes from MongoDB */}
        {themes.length > 0 && (
          <div data-reveal className="mt-8 p-5 sm:p-6 rounded-2xl surface border border-[#9CEBFF]/20 flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
            <div className="shrink-0">
              <p className="eyebrow">Live Box Themes</p>
              <p className="mt-1 text-sm text-white font-semibold">🎄 Customize your box with {themes.length}+ active themes</p>
            </div>
            <ul className="chip-row -mx-1 px-1 md:flex-wrap" aria-label="Active Mystery Box Themes">
              {themes.map((theme) => (
                <li key={theme._id} className="chip">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: theme.accentColor || '#FFC857' }}
                    aria-hidden="true"
                  />
                  <span>{theme.name}</span>
                  {theme.isPopular && <span className="text-[10px] font-bold text-[#FFC857]">★</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ====================================================================
          4. MYSTERY BOX COLLECTION (LIVE MONGODB PRODUCTS)
      ==================================================================== */}
      <section id="collection" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <SectionHeader
          eyebrow="Mystery Box Collection"
          title="Signature Winter & Gift Mystery Boxes"
          subtitle="Real-time stock, custom gift options, and instant online checkout. Pick your favorite tier below."
          action={
            <Link to="/shop" className="group hidden sm:inline-flex items-center gap-1.5 text-sm font-bold text-[#9CEBFF] hover:text-white transition-colors">
              View All Boxes <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          }
        />

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
            <CardSkeleton /><CardSkeleton /><CardSkeleton />
          </div>
        ) : productsError ? (
          <div className="frost-card rounded-2xl p-8 text-center" role="alert">
            <p className="text-sm text-[#EAF8FF]/80">{productsError}</p>
            <button onClick={() => setReloadKey((key) => key + 1)} className="btn btn-secondary h-10 px-5 mt-4">
              <RotateCw className="w-4 h-4" strokeWidth={1.75} /> Retry
            </button>
          </div>
        ) : products.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
              {products.map((product, idx) => (
                <div key={product._id} data-reveal style={{ '--reveal-delay': `${Math.min(idx, 5) * 70}ms` }} className="flex">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
            <div data-reveal className="mt-10 text-center">
              <Link to="/shop" className="btn btn-gold rounded-full h-12 px-8 w-full sm:w-auto font-extrabold">
                Browse Full Mystery Collection <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </>
        ) : (
          <p className="text-center text-sm text-white/60">No products are currently available.</p>
        )}
      </section>

      {/* ====================================================================
          5. SPECIAL REWARDS (LUCKY WHEEL SHOWCASE)
      ==================================================================== */}
      <section id="special-rewards" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <div className="relative frost-card rounded-3xl p-6 sm:p-10 lg:p-12 overflow-hidden border border-[#FFC857]/35">
          <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#FFC857]/15 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#E50925]/20 blur-3xl" aria-hidden="true" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 text-center lg:text-left">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFC857]/15 border border-[#FFC857]/40 text-[#FFC857] text-xs font-extrabold uppercase tracking-wider">
                <Crown className="w-3.5 h-3.5" /> Special Winter Rewards
              </span>
              <h2 className="mt-4 font-display text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                Unlock the Lucky Reward Wheel!
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#EAF8FF]/75 leading-relaxed">
                Every confirmed paid order unlocks a real server-verified spin on our Lucky Reward Wheel right on your Order Confirmation page — awarding instant coupon codes, free gifts, and cashback vouchers saved directly to your account.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
                <Link to="/shop" className="btn btn-christmas h-12 px-7 text-sm font-extrabold">
                  <Sparkles className="w-4 h-4 text-[#FFC857]" /> Order &amp; Unlock Spin
                </Link>
                <Link to="/my-orders" className="btn btn-secondary h-12 px-6 text-sm rounded-full">
                  View My Orders
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {rewardPoolPreview.map((reward, idx) => (
                <div
                  key={reward.code}
                  data-reveal
                  style={{ '--reveal-delay': `${idx * 70}ms` }}
                  className={`p-5 rounded-2xl bg-gradient-to-br ${reward.tone} border backdrop-blur-md flex flex-col justify-between gap-3 hover:-translate-y-1 transition-transform duration-300`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">{reward.tag}</span>
                    <Award className="w-5 h-5 shrink-0" />
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-white">{reward.title}</h3>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
                    <span className="text-white/65">Reward Code</span>
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#07152F]/75 text-white">{reward.code}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          6. HOW IT WORKS
      ==================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <SectionHeader
          eyebrow="How It Works"
          title="Three Simple Steps to Winter Magic"
          subtitle="From customizing your surprise to secure Cashfree checkout and unlocking your Lucky Reward."
        />

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {steps.map((step, idx) => (
            <li
              key={step.title}
              data-reveal
              style={{ '--reveal-delay': `${idx * 80}ms` }}
              className="frost-card rounded-2xl p-6 sm:p-7"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex w-10 h-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#E50925] to-[#B1061C] border border-[#FFC857]/50 font-display text-sm font-black text-white shadow-md">
                  {step.num}
                </span>
                <Snowflake className="w-4 h-4 text-[#9CEBFF]/45" />
              </div>
              <h3 className="mt-5 font-display text-lg font-bold text-white">{step.title}</h3>
              <p className="mt-2 text-sm text-[#EAF8FF]/70 leading-relaxed">{step.body}</p>
            </li>
          ))}
        </ol>

        <div data-reveal className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#9CEBFF]/80">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#FFC857]" strokeWidth={1.85} /> Secure online checkout with Cashfree</span>
          <span className="inline-flex items-center gap-2"><Truck className="w-4 h-4 text-[#9CEBFF]" strokeWidth={1.85} /> Tracked delivery across India</span>
        </div>
      </section>

      {/* ====================================================================
          7. VERIFIED CUSTOMER REVIEWS + FAQ
      ==================================================================== */}
      {reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
          <SectionHeader
            eyebrow="Happy Unboxings"
            title="What Our Customers Say"
            action={
              <Link to="/reviews" className="group inline-flex items-center gap-1.5 text-sm font-bold text-[#9CEBFF] hover:text-white transition-colors">
                All Reviews <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            }
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {reviews.map((rev, idx) => {
              const reviewerName = rev.user?.name || 'Happy Customer';
              return (
                <article
                  key={rev._id}
                  data-reveal
                  style={{ '--reveal-delay': `${idx * 70}ms` }}
                  className="frost-card rounded-2xl p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-0.5 text-[#FFC857]" aria-label={`${rev.rating || 5} out of 5 stars`}>
                        {[...Array(rev.rating || 5)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#FFC857]" aria-hidden="true" />
                        ))}
                      </div>
                      {rev.isVerifiedPurchase && (
                        <span className="badge badge-success">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#EAF8FF]/85 leading-relaxed">"{rev.comment}"</p>
                  </div>
                  <div className="pt-3 border-t border-white/10 flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-[#153C75] border border-[#9CEBFF]/30 text-[#9CEBFF] flex items-center justify-center font-bold text-xs">
                      {reviewerName.trim().charAt(0).toUpperCase() || 'H'}
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-white truncate">{reviewerName}</span>
                      <span className="block text-[11px] text-white/50">{new Date(rev.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
        <div data-reveal className="text-center max-w-xl mx-auto mb-8">
          <span className="eyebrow inline-flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" /> Winter Event FAQ
          </span>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="frost-card rounded-2xl divide-y divide-[#9CEBFF]/15">
          {homeFaqs.map((faq, idx) => {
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
                    className="w-full px-5 py-4 sm:px-6 sm:py-5 text-left font-semibold text-white text-sm sm:text-base flex justify-between items-center gap-4 hover:bg-white/[0.03] transition-colors"
                  >
                    <span>{faq.q}</span>
                    <span className="accordion-icon w-8 h-8 rounded-full border border-[#9CEBFF]/30 flex items-center justify-center text-[#FFC857] shrink-0" aria-hidden="true">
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
                    <p className="px-5 sm:px-6 pb-5 -mt-1 text-sm text-[#EAF8FF]/75 leading-relaxed">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 text-center">
          <Link to="/faq" className="text-sm font-bold text-[#9CEBFF] hover:text-[#FFC857] transition-colors inline-flex items-center gap-1.5">
            View Full Help Center <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

    </div>
  );
};
