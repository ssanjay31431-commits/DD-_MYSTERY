import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Star, ShoppingBag, Check, Sparkles, Loader2 } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { OptimizedImage } from '../common/OptimizedImage';
import { safeSetSessionItem, sanitizeProduct } from '../../utils/storage';
import { isVariantProduct, priceRange, isSoldOut } from '../../utils/variants';

const diwaliCampaignStartsAt = Date.parse('2026-10-29T00:00:00+05:30');
const diwaliCampaignEndsAt = Date.parse('2026-11-09T00:00:00+05:30');

// Same defaults Buy Now has always used; the customer can edit them in the cart or customizer.
const defaultCustomization = (product) => ({
  recipientName: 'Birthday Star',
  birthdayDate: new Date().toISOString().split('T')[0],
  favoriteColor: product.price === 499 ? 'Purple' : 'Pink',
  theme: product.price === 499 ? 'Nostalgia' : 'Choco Party',
  personalMessage: `Happy Birthday! Enjoy your ${product.name} surprise!`
});

export const ProductCard = ({ product, imageLoading = 'lazy' }) => {
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [cartState, setCartState] = useState('idle');
  const resetTimer = useRef(null);
  const isWishlisted = isInWishlist(product._id);
  const isDiwaliEdition =
    /diwali/i.test([product.name, product.tagline, product.tag].filter(Boolean).join(' ')) &&
    Date.now() >= diwaliCampaignStartsAt &&
    Date.now() < diwaliCampaignEndsAt;

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  // Variant products are one card; the customer picks the colour/design on the details page.
  const hasVariants = isVariantProduct(product);
  const range = priceRange(product);
  const soldOut = isSoldOut(product);
  const contentsCount = product.contents?.length || (product.price === 499 ? 16 : 5);
  const contentsLabel = hasVariants
    ? `${product.variants.length} options available`
    : product.price === 499 ? `${contentsCount}+ Nostalgia Items` : `${contentsCount} Surprise Gifts`;
  const discount = product.originalPrice > product.price
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : 0;
  const contentNames = (product.contents || [])
    .map((item) => (typeof item === 'object' ? item?.name : item))
    .filter(Boolean);
  const hasRating = Number(product.numReviews) > 0 && Number(product.rating) > 0;

  const handleBuyNow = (e) => {
    e.preventDefault();
    const buyNowItem = {
      _id: `buynow_${Date.now()}`,
      product: sanitizeProduct(product),
      customization: defaultCustomization(product),
      quantity: 1,
      unitPrice: product.price || 499
    };
    safeSetSessionItem('dd_buynow_item', buyNowItem);
    navigate('/checkout', { state: { isBuyNow: true } });
  };

  const handleAddToCart = async () => {
    if (cartState === 'adding') return;
    setCartState('adding');
    try {
      const result = await addToCart(product, defaultCustomization(product), 1);
      if (result && result.success === false) {
        setCartState('idle');
        return;
      }
      setCartState('added');
    } catch {
      setCartState('idle');
      return;
    }
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCartState('idle'), 1800);
  };

  return (
    <article className="group surface surface-hover rounded-2xl overflow-hidden flex flex-col w-full">
      {/* Image */}
      <div className="relative">
        <Link
          to={`/product/${product._id}`}
          className={`product-media block aspect-square ${isDiwaliEdition ? 'ring-2 ring-inset ring-amber-300/70' : ''}`}
          aria-label={`View ${product.name}`}
        >
          <OptimizedImage
            src={product.image}
            alt={product.name}
            loading={imageLoading}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
            className="w-full h-full object-cover"
          />
        </Link>

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {isDiwaliEdition ? (
            <span className="badge bg-amber-400 text-[#1a1203]">Diwali Edition</span>
          ) : product.tag ? (
            <span className="badge badge-new uppercase">{product.tag}</span>
          ) : null}
          {discount > 0 && <span className="badge badge-sale">-{discount}%</span>}
          {soldOut && <span className="badge badge-muted">Sold out</span>}
        </div>

        <button
          onClick={() => toggleWishlist(product._id)}
          className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/65 transition-colors"
          title="Save to Wishlist"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isWishlisted}
        >
          <Heart className={`w-[18px] h-[18px] ${isWishlisted ? 'text-rose-400 fill-rose-400' : ''}`} strokeWidth={1.75} />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-xs text-white/45">
          <span>{contentsLabel}</span>
          {hasRating && (
            <span className="inline-flex items-center gap-1 text-white/70">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {Number(product.rating).toFixed(1)}
              <span className="text-white/40">({product.numReviews})</span>
            </span>
          )}
        </div>

        <h3 className="mt-2 text-[17px] font-semibold leading-snug">
          <Link to={`/product/${product._id}`} className="hover:text-white/80 transition-colors">
            {product.name}
          </Link>
        </h3>
        {product.tagline && product.tagline !== product.name && (
          <p className="mt-0.5 text-sm text-white/55 line-clamp-1">"{product.tagline}"</p>
        )}
        <p className="mt-2 text-sm text-white/50 line-clamp-2 leading-relaxed">{product.description}</p>

        {contentNames.length > 0 && (
          <p className="mt-3 text-xs text-white/45 line-clamp-1">
            <span className="text-white/65 font-medium">What's inside: </span>
            {contentNames.slice(0, 3).join(', ')}
            {contentNames.length > 3 && ` +${contentNames.length - 3} more`}
          </p>
        )}

        {isDiwaliEdition && (
          <p className="mt-3 text-xs font-medium text-amber-300">Festive surprise · Diwali week edition</p>
        )}

        {/* Price */}
        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-white tracking-[-0.02em]">
              {hasVariants && range.min !== range.max && <span className="text-sm font-medium text-white/50">From </span>}
              ₹{hasVariants ? range.min : product.price}
            </span>
            {discount > 0 && (
              <>
                <span className="text-sm text-white/40 line-through">₹{product.originalPrice}</span>
                <span className="text-sm font-semibold text-emerald-400">{discount}% off</span>
              </>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-white/40">Full Online Payment · Secure checkout</p>
        </div>

        {/* Actions */}
        {hasVariants ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            to={`/product/${product._id}`}
            className={`btn col-span-2 h-11 ${soldOut ? 'btn-secondary' : 'btn-primary'}`}
          >
            {soldOut ? 'View product (sold out)' : `Choose Option (${product.variants.length})`}
          </Link>
        </div>
        ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={handleBuyNow} className="btn btn-primary col-span-2 h-11">
            Buy Now (₹{product.price})
          </button>
          <button
            onClick={handleAddToCart}
            className="btn btn-secondary h-10 text-[13px]"
            aria-live="polite"
            disabled={cartState === 'adding'}
          >
            {cartState === 'adding' ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Adding</>
            ) : cartState === 'added' ? (
              <><Check className="w-4 h-4 text-emerald-400" /> Added</>
            ) : (
              <><ShoppingBag className="w-4 h-4" strokeWidth={1.75} /> Add to cart</>
            )}
          </button>
          <Link to={`/customize/${product._id}`} className="btn btn-secondary h-10 text-[13px]">
            <Sparkles className="w-4 h-4" strokeWidth={1.75} /> Customize
          </Link>
        </div>
        )}
      </div>
    </article>
  );
};
