import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Star, ShoppingBag, Check, Sparkles, Loader2 } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { OptimizedImage } from '../common/OptimizedImage';
import { safeSetSessionItem, sanitizeProduct } from '../../utils/storage';
import { isVariantProduct, priceRange, isSoldOut, getDefaultVariant, variantPrice, toCartVariant } from '../../utils/variants';

const buildCustomization = (product, { isClothing, selectedSize, selectedColor }) => ({
  recipientName: isClothing ? 'DD Clothing Order' : 'Birthday Star',
  birthdayDate: new Date().toISOString().split('T')[0],
  favoriteColor: selectedColor || (product.price === 499 ? 'Purple' : 'Pink'),
  theme: isClothing ? (selectedSize ? `Size ${selectedSize}` : (product.tag || 'DD Clothing')) : (product.price === 499 ? 'Nostalgia' : 'Choco Party'),
  selectedSize: selectedSize || '',
  selectedColor: selectedColor || '',
  personalMessage: isClothing
    ? ([selectedSize && `Size: ${selectedSize}`, selectedColor && `Colour: ${selectedColor}`].filter(Boolean).join(' • ') || `Order for ${product.name}`)
    : `Happy Birthday! Enjoy your ${product.name} surprise!`
});

export const ProductCard = ({ product, imageLoading = 'lazy' }) => {
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [cartState, setCartState] = useState('idle');
  const resetTimer = useRef(null);
  const isWishlisted = isInWishlist(product._id);

  const hasVariants = isVariantProduct(product);
  const isClothing = product.categoryName === 'DD Clothing';
  const availableSizes = Array.isArray(product.availableSizes) ? product.availableSizes : [];
  const availableColors = Array.isArray(product.availableColors) ? product.availableColors : [];
  const hasClothChoices = !hasVariants && (availableSizes.length > 0 || availableColors.length > 0);
  const hasOptions = hasVariants || hasClothChoices;

  const sizePrices = Array.isArray(product.sizePrices) ? product.sizePrices : [];
  const clothPriceVals = sizePrices.map((sp) => Number(sp.price)).filter((n) => Number.isFinite(n) && n > 0);
  const clothPriceRange = clothPriceVals.length > 0
    ? { min: Math.min(...clothPriceVals), max: Math.max(...clothPriceVals) }
    : null;
  const displayPrice = clothPriceRange ? clothPriceRange.min : product.price;
  // Front card ALWAYS displays the Main Product Photo (`product.image`).
  const displayImage = product.image;
  const range = priceRange(product);
  const isClothOut = hasClothChoices && Number(product.stock || 0) <= 0 &&
    availableColors.some((c) => (Array.isArray(c.sizeStocks) && c.sizeStocks.length > 0) || (c.stock !== null && c.stock !== undefined));
  const soldOut = isSoldOut(product) || product.status === 'OUT_OF_STOCK' || isClothOut;
  const contentsCount = product.contents?.length || (product.price === 499 ? 16 : 5);
  const contentsLabel = hasVariants
    ? `${product.variants.length} ${isClothing ? 'options' : 'options available'}`
    : hasClothChoices
      ? `${[
          availableColors.length > 0 && `${availableColors.length} Colours`,
          availableSizes.length > 0 && `${availableSizes.length} Sizes`
        ].filter(Boolean).join(' · ')}`
      : isClothing
        ? (product.tag || 'DD Clothing')
        : product.price === 499 ? `${contentsCount}+ Nostalgia Items` : `${contentsCount} Surprise Gifts`;
  const discount = product.originalPrice > displayPrice
    ? Math.round((1 - displayPrice / product.originalPrice) * 100)
    : 0;
  const contentNames = (product.contents || [])
    .map((item) => (typeof item === 'object' ? item?.name : item))
    .filter(Boolean);
  const hasRating = Number(product.numReviews) > 0 && Number(product.rating) > 0;

  const handleBuyNow = (e) => {
    e.preventDefault();
    if (soldOut) return;
    const buyNowItem = {
      _id: `buynow_${Date.now()}`,
      product: sanitizeProduct(product),
      customization: buildCustomization(product, { isClothing, selectedSize: '', selectedColor: '' }),
      quantity: 1,
      unitPrice: displayPrice || 499
    };
    safeSetSessionItem('dd_buynow_item', buyNowItem);
    navigate('/checkout', { state: { isBuyNow: true } });
  };

  const handleAddToCart = async () => {
    if (cartState === 'adding' || soldOut) return;
    setCartState('adding');
    try {
      const result = await addToCart(
        product,
        buildCustomization(product, { isClothing, selectedSize: '', selectedColor: '' }),
        1,
        null
      );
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
    <article className="group bg-white border border-[#F3BFD1] hover:border-[#E69CB6] rounded-2xl overflow-hidden flex flex-col w-full shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-lg)] transition-all duration-300">
      {/* Image */}
      <div className="relative">
        <Link
          to={`/product/${product._id}`}
          className={`product-media block ${isClothing ? 'aspect-[4/3] bg-[#FFF7FA]' : 'aspect-square'}`}
          aria-label={`View ${product.name}`}
        >
          <OptimizedImage
            src={displayImage}
            alt={product.name}
            loading={imageLoading}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
            className={`w-full h-full ${isClothing ? 'object-contain p-1.5' : 'object-cover'}`}
          />
        </Link>

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {product.tag ? (
            <span className="badge badge-new uppercase">{product.tag}</span>
          ) : null}
          {(product.hasModel3d || /pant|trouser/i.test(`${product.tag || ''} ${product.name || ''}`)) && (
            <span className="px-2 py-0.5 rounded-full bg-[#111111]/90 text-amber-300 text-[10px] font-bold uppercase tracking-wider shadow-sm">
              3D View
            </span>
          )}
          {discount > 0 && <span className="badge badge-sale">-{discount}%</span>}
          {soldOut && <span className="badge badge-muted">Sold out</span>}
        </div>

        <button
          onClick={() => toggleWishlist(product._id)}
          className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-neutral-200 text-neutral-700 flex items-center justify-center hover:bg-white shadow-sm transition-colors"
          title="Save to Wishlist"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isWishlisted}
        >
          <Heart className={`w-[18px] h-[18px] ${isWishlisted ? 'text-rose-500 fill-rose-500' : ''}`} strokeWidth={1.75} />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-xs text-neutral-500">
          <span className="font-medium">{contentsLabel}</span>
          {hasRating && (
            <span className="inline-flex items-center gap-1 text-[#111111] font-medium">
              <Star className="w-3.5 h-3.5 fill-[#00B67A] text-[#00B67A]" />
              {Number(product.rating).toFixed(1)}
              <span className="text-neutral-400">({product.numReviews})</span>
            </span>
          )}
        </div>

        <h3 className="mt-2 text-[17px] font-semibold leading-snug text-[#111111]">
          <Link to={`/product/${product._id}`} className="hover:text-[#B03A6C] transition-colors">
            {product.name}
          </Link>
        </h3>
        {product.tagline && product.tagline !== product.name && (
          <p className="mt-0.5 text-sm text-neutral-500 line-clamp-1">"{product.tagline}"</p>
        )}
        <p className="mt-2 text-sm text-neutral-600 line-clamp-2 leading-relaxed">{product.description}</p>

        {/* Clean swatch & size preview on card — tap card to pick inside */}
        {hasClothChoices && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {availableColors.length > 0 && (
              <div className="flex items-center gap-1">
                {availableColors.slice(0, 6).map((color) => (
                  <span
                    key={color.name}
                    title={color.name}
                    className="w-4 h-4 rounded-full border border-neutral-300 shrink-0"
                    style={{ backgroundColor: color.hex || '#111111' }}
                  />
                ))}
                {availableColors.length > 6 && (
                  <span className="text-[11px] font-medium text-neutral-500">+{availableColors.length - 6}</span>
                )}
              </div>
            )}
            {availableSizes.length > 0 && (
              <span className="text-[11px] font-medium text-neutral-600 bg-[#FFF7FA] border border-[#F3BFD1] px-2 py-0.5 rounded-full">
                Sizes: {availableSizes[0]}–{availableSizes[availableSizes.length - 1]}
              </span>
            )}
          </div>
        )}

        {contentNames.length > 0 && (
          <p className="mt-3 text-xs text-neutral-500 line-clamp-1">
            <span className="text-neutral-800 font-medium">What's inside: </span>
            {contentNames.slice(0, 3).join(', ')}
            {contentNames.length > 3 && ` +${contentNames.length - 3} more`}
          </p>
        )}

        {/* Price */}
        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-[#111111] tracking-[-0.02em]">
              {((hasVariants && range.min !== range.max) || (clothPriceRange && clothPriceRange.min !== clothPriceRange.max)) && (
                <span className="text-sm font-medium text-neutral-500">From </span>
              )}
              ₹{hasVariants ? range.min : displayPrice}
            </span>
            {discount > 0 && (
              <>
                <span className="text-sm text-neutral-400 line-through">₹{product.originalPrice}</span>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">{discount}% off</span>
              </>
            )}
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">Full Online Payment · Secure checkout</p>
        </div>

        {/* Actions */}
        {hasOptions ? (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link
              to={`/product/${product._id}`}
              className={`btn col-span-2 h-11 ${soldOut ? 'btn-secondary' : 'btn-primary'}`}
            >
              {soldOut
                ? 'View product (sold out)'
                : hasClothChoices
                  ? 'Select Colour & Size →'
                  : `Choose ${isClothing ? 'Size / Option' : 'Option'} (${product.variants.length}) →`}
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={handleBuyNow}
              disabled={soldOut}
              className="btn btn-primary col-span-2 h-11 disabled:opacity-40"
            >
              {soldOut ? 'Out of Stock' : `Buy Now (₹${displayPrice}) →`}
            </button>
            <button
              onClick={handleAddToCart}
              className={`btn btn-secondary h-10 text-[13px] ${isClothing ? 'col-span-2' : ''}`}
              aria-live="polite"
              disabled={cartState === 'adding' || soldOut}
            >
              {cartState === 'adding' ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Adding</>
              ) : cartState === 'added' ? (
                <><Check className="w-4 h-4 text-emerald-600" /> Added</>
              ) : (
                <><ShoppingBag className="w-4 h-4" strokeWidth={1.75} /> Add to cart</>
              )}
            </button>
            {!isClothing && (
              <Link to={`/customize/${product._id}`} className="btn btn-secondary h-10 text-[13px]">
                <Sparkles className="w-4 h-4 text-[#B03A6C]" strokeWidth={1.75} /> Customize
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
