import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Star, ShoppingBag, Check, Sparkles, Loader2 } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { OptimizedImage } from '../common/OptimizedImage';
import { safeSetSessionItem, sanitizeProduct } from '../../utils/storage';
import { isVariantProduct, priceRange, isSoldOut } from '../../utils/variants';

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
    <article className="group frost-card rounded-2xl overflow-hidden flex flex-col w-full">
      {/* Image */}
      <div className="relative">
        <Link
          to={`/product/${product._id}`}
          className="product-media block aspect-square"
          aria-label={`View ${product.name}`}
        >
          <OptimizedImage
            src={product.image}
            alt={product.name}
            loading={imageLoading}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07152F]/60 via-transparent to-transparent pointer-events-none" />
        </Link>

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {product.tag ? (
            <span className="badge badge-new uppercase">{product.tag}</span>
          ) : null}
          {discount > 0 && <span className="badge badge-sale">-{discount}%</span>}
          {soldOut && <span className="badge badge-muted">Sold out</span>}
        </div>

        <button
          onClick={() => toggleWishlist(product._id)}
          className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-[#07152F]/70 backdrop-blur-md border border-[#9CEBFF]/25 text-white flex items-center justify-center hover:border-[#FFC857]/60 hover:bg-[#07152F]/90 transition-colors"
          title="Save to Wishlist"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isWishlisted}
        >
          <Heart className={`w-[18px] h-[18px] ${isWishlisted ? 'text-[#E50925] fill-[#E50925]' : ''}`} strokeWidth={1.75} />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-xs text-[#9CEBFF]/75">
          <span className="font-semibold">{contentsLabel}</span>
          {hasRating && (
            <span className="inline-flex items-center gap-1 text-white">
              <Star className="w-3.5 h-3.5 fill-[#FFC857] text-[#FFC857]" />
              <span className="font-bold">{Number(product.rating).toFixed(1)}</span>
              <span className="text-white/50">({product.numReviews})</span>
            </span>
          )}
        </div>

        <h3 className="mt-2 font-display text-[17px] font-bold leading-snug text-white">
          <Link to={`/product/${product._id}`} className="hover:text-[#FFC857] transition-colors">
            {product.name}
          </Link>
        </h3>
        {product.tagline && product.tagline !== product.name && (
          <p className="mt-0.5 text-sm text-[#9CEBFF]/80 line-clamp-1">"{product.tagline}"</p>
        )}
        <p className="mt-2 text-sm text-[#EAF8FF]/65 line-clamp-2 leading-relaxed">{product.description}</p>

        {contentNames.length > 0 && (
          <p className="mt-3 text-xs text-[#EAF8FF]/60 line-clamp-1">
            <span className="text-[#FFC857] font-semibold">Inside: </span>
            {contentNames.slice(0, 3).join(', ')}
            {contentNames.length > 3 && ` +${contentNames.length - 3} more`}
          </p>
        )}

        {/* Price */}
        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-white tracking-[-0.02em]">
              {hasVariants && range.min !== range.max && <span className="text-sm font-medium text-[#9CEBFF]/70">From </span>}
              ₹{hasVariants ? range.min : product.price}
            </span>
            {discount > 0 && (
              <>
                <span className="text-sm text-white/45 line-through">₹{product.originalPrice}</span>
                <span className="text-xs font-extrabold text-emerald-300 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25">{discount}% OFF</span>
              </>
            )}
          </div>
          <p className="mt-1 text-[11px] text-[#9CEBFF]/65">Full Online Payment · Safe Cashfree Checkout</p>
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
                <><Check className="w-4 h-4 text-emerald-300" /> Added</>
              ) : (
                <><ShoppingBag className="w-4 h-4" strokeWidth={1.75} /> Add to cart</>
              )}
            </button>
            <Link to={`/customize/${product._id}`} className="btn btn-secondary h-10 text-[13px]">
              <Sparkles className="w-4 h-4 text-[#FFC857]" strokeWidth={1.75} /> Customize
            </Link>
          </div>
        )}
      </div>
    </article>
  );
};
