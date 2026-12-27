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

  const [selectedSize, setSelectedSize] = useState(() => availableSizes[0] || '');
  const [selectedColor, setSelectedColor] = useState(() => availableColors[0]?.name || '');
  const [selectedVariantId, setSelectedVariantId] = useState(() => getDefaultVariant(product)?._id || '');

  useEffect(() => {
    setSelectedSize((prev) => (availableSizes.includes(prev) ? prev : (availableSizes[0] || '')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product._id]);

  useEffect(() => {
    setSelectedColor((prev) => (availableColors.some((c) => c.name === prev) ? prev : (availableColors[0]?.name || '')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product._id]);

  useEffect(() => {
    setSelectedVariantId(getDefaultVariant(product)?._id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product._id]);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const selectedVariant = hasVariants
    ? (product.variants.find((v) => String(v._id) === String(selectedVariantId)) || getDefaultVariant(product))
    : null;
  const selectedColorObj = availableColors.find((c) => c.name === selectedColor) || availableColors[0] || null;
  const getColorSizeStock = (colorObj, sz) => {
    if (!colorObj) return null;
    if (Array.isArray(colorObj.sizeStocks) && colorObj.sizeStocks.length > 0 && sz) {
      const entry = colorObj.sizeStocks.find((s) => String(s.size).toLowerCase() === String(sz).toLowerCase());
      return entry ? Math.max(0, Number(entry.stock) || 0) : 0;
    }
    if (colorObj.stock !== null && colorObj.stock !== undefined) {
      return Math.max(0, Number(colorObj.stock) || 0);
    }
    return null;
  };
  const selectedClothStock = !hasVariants ? getColorSizeStock(selectedColorObj, selectedSize) : null;
  const isClothOptionOut = selectedClothStock !== null && selectedClothStock <= 0;

  const handleSelectColorCard = (colorObj) => {
    setSelectedColor(colorObj.name);
    if (Array.isArray(colorObj.sizeStocks) && colorObj.sizeStocks.length > 0) {
      const currentOk = colorObj.sizeStocks.some(
        (s) => String(s.size).toLowerCase() === String(selectedSize).toLowerCase() && Number(s.stock) > 0
      );
      if (!currentOk) {
        const firstInStock = colorObj.sizeStocks.find((s) => Number(s.stock) > 0);
        if (firstInStock) setSelectedSize(firstInStock.size);
      }
    }
  };

  const displayPrice = selectedVariant ? variantPrice(product, selectedVariant) : product.price;
  const displayImage = selectedVariant?.image || selectedColorObj?.image || product.image;
  const range = priceRange(product);
  const soldOut = isSoldOut(product) || (product.status === 'OUT_OF_STOCK');
  const selectedVariantSoldOut = Boolean(selectedVariant) && !(selectedVariant.stock > 0);
  const optionUnavailable = soldOut || selectedVariantSoldOut || isClothOptionOut;
  const contentsCount = product.contents?.length || (product.price === 499 ? 16 : 5);
  const contentsLabel = hasVariants
    ? `${product.variants.length} ${isClothing ? 'options' : 'options available'}`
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
    if (optionUnavailable) return;
    const buyNowProduct = sanitizeProduct(product);
    if (displayImage) buyNowProduct.image = displayImage;
    const buyNowItem = {
      _id: `buynow_${Date.now()}`,
      product: buyNowProduct,
      customization: buildCustomization(product, { isClothing, selectedSize, selectedColor }),
      quantity: 1,
      unitPrice: displayPrice || 499,
      ...(selectedVariant ? { variant: toCartVariant(selectedVariant) } : {})
    };
    safeSetSessionItem('dd_buynow_item', buyNowItem);
    navigate('/checkout', { state: { isBuyNow: true } });
  };

  const handleAddToCart = async () => {
    if (cartState === 'adding' || optionUnavailable) return;
    setCartState('adding');
    try {
      const result = await addToCart(
        product,
        buildCustomization(product, { isClothing, selectedSize, selectedColor }),
        1,
        selectedVariant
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
          to={`/product/${product._id}${selectedVariant ? `?variant=${selectedVariant._id}` : ''}`}
          className="product-media block aspect-square"
          aria-label={`View ${product.name}`}
        >
          <OptimizedImage
            src={displayImage}
            alt={product.name}
            loading={imageLoading}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
            className="w-full h-full object-cover"
          />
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
          <Link to={`/product/${product._id}${selectedVariant ? `?variant=${selectedVariant._id}` : ''}`} className="hover:text-[#B03A6C] transition-colors">
            {product.name}
          </Link>
        </h3>
        {product.tagline && product.tagline !== product.name && (
          <p className="mt-0.5 text-sm text-neutral-500 line-clamp-1">"{product.tagline}"</p>
        )}
        <p className="mt-2 text-sm text-neutral-600 line-clamp-2 leading-relaxed">{product.description}</p>

        {/* Inline Variant Picker directly on Card */}
        {hasVariants && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-neutral-700">
              {isClothing ? 'Size / Option:' : 'Option:'} <span className="text-[#111111]">{selectedVariant?.name}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {product.variants.map((variant) => {
                const active = String(variant._id) === String(selectedVariant?._id);
                const out = !(variant.stock > 0);
                return (
                  <button
                    key={variant._id}
                    type="button"
                    disabled={out}
                    onClick={() => setSelectedVariantId(variant._id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FFF7FA] text-neutral-700 border-[#F3BFD1] hover:border-[#111111]'
                    } ${out ? 'opacity-40 line-through cursor-not-allowed' : ''}`}
                  >
                    {variant.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Quick Colour Selector directly on Card */}
        {availableColors.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-neutral-700">
                Colour: <span className="text-[#111111]">{selectedColor}</span>
              </p>
              {selectedColorObj && selectedColorObj.stock !== null && selectedColorObj.stock !== undefined && (
                <span className={`text-[10px] font-bold ${selectedColorObj.stock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {selectedColorObj.stock > 0 ? `${selectedColorObj.stock} in stock` : 'Sold out'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableColors.map((color) => {
                const active = selectedColor === color.name;
                const colOut = color.stock !== null && color.stock !== undefined && color.stock <= 0;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => handleSelectColorCard(color)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FFF7FA] text-neutral-700 border-[#F3BFD1] hover:border-[#111111]'
                    } ${colOut ? 'opacity-50' : ''}`}
                    title={color.name}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-neutral-300 shrink-0"
                      style={{ backgroundColor: color.hex || '#111111' }}
                    />
                    {color.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Quick Size Selector directly on Card */}
        {!hasVariants && availableSizes.length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-neutral-700">
                Size: <span className="text-[#111111]">{selectedSize}</span>
              </p>
              {selectedClothStock !== null && (
                <span className={`text-[10px] font-bold ${selectedClothStock <= 0 ? 'text-rose-600' : selectedClothStock <= 5 ? 'text-amber-600' : 'text-emerald-700'}`}>
                  {selectedClothStock <= 0 ? 'Out of stock' : selectedClothStock <= 5 ? `Only ${selectedClothStock} left` : `${selectedClothStock} left`}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableSizes.map((sz) => {
                const active = selectedSize === sz;
                const szStock = getColorSizeStock(selectedColorObj, sz);
                const out = szStock !== null && szStock <= 0;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={out}
                    onClick={() => setSelectedSize(sz)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FFF7FA] text-neutral-700 border-[#F3BFD1] hover:border-[#111111]'
                    } ${out ? 'opacity-40 line-through cursor-not-allowed' : ''}`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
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
              {hasVariants && !selectedVariant && range.min !== range.max && <span className="text-sm font-medium text-neutral-500">From </span>}
              ₹{displayPrice}
            </span>
            {discount > 0 && (
              <>
                <span className="text-sm text-neutral-400 line-through">₹{product.originalPrice}</span>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">{discount}% off</span>
              </>
            )}
          </div>
          <p className="mt-1 text-[11px] text-neutral-400">Full Online Payment · Direct to Checkout</p>
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={handleBuyNow}
            disabled={optionUnavailable}
            className="btn btn-primary col-span-2 h-11 disabled:opacity-40"
          >
            {optionUnavailable ? 'Out of Stock' : `Buy Now (₹${displayPrice}) →`}
          </button>
          <button
            onClick={handleAddToCart}
            className={`btn btn-secondary h-10 text-[13px] ${isClothing || hasVariants ? 'col-span-2' : ''}`}
            aria-live="polite"
            disabled={cartState === 'adding' || optionUnavailable}
          >
            {cartState === 'adding' ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Adding</>
            ) : cartState === 'added' ? (
              <><Check className="w-4 h-4 text-emerald-600" /> Added</>
            ) : (
              <><ShoppingBag className="w-4 h-4" strokeWidth={1.75} /> Add to cart</>
            )}
          </button>
          {!isClothing && !hasVariants && (
            <Link to={`/customize/${product._id}`} className="btn btn-secondary h-10 text-[13px]">
              <Sparkles className="w-4 h-4 text-[#B03A6C]" strokeWidth={1.75} /> Customize
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};
