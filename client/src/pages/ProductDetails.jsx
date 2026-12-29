import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, Check, Gift, Heart, Star, ArrowLeft, ShoppingBag, Zap, Award, ShieldCheck, Box, Image as ImageIcon } from 'lucide-react';
import API from '../services/api';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { OptimizedImage } from '../components/common/OptimizedImage';
import { ProductGallery } from '../components/product/ProductGallery';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { safeSetSessionItem, sanitizeProduct } from '../utils/storage';
import { isVariantProduct, findVariant, getDefaultVariant, variantPrice, toCartVariant } from '../utils/variants';

const BoutiqueRack3DViewer = lazy(() =>
  import('../components/product/BoutiqueRack3DViewer').then((m) => ({ default: m.BoutiqueRack3DViewer }))
);

const MAX_QUANTITY = 20;

export const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [colorPicked, setColorPicked] = useState(false);
  const [viewMode, setViewMode] = useState('photos');
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const { toggleWishlist, isInWishlist } = useWishlist();
  const { addToCart } = useCart();

  // Variant products: the selection lives in the URL (?variant=) so it survives refresh and sharing.
  const hasVariants = isVariantProduct(product);
  const selectedVariant = hasVariants
    ? (findVariant(product, searchParams.get('variant')) || getDefaultVariant(product))
    : null;
  const availableColors = Array.isArray(product?.availableColors) ? product.availableColors : [];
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
  const clothOptionStock = !hasVariants ? getColorSizeStock(selectedColorObj, selectedSize) : null;
  const availableStock = selectedVariant ? Math.max(0, selectedVariant.stock || 0) : clothOptionStock;
  const isSelectedSoldOut = availableStock !== null && availableStock <= 0;
  const maxQuantity = availableStock !== null ? Math.min(MAX_QUANTITY, Math.max(1, availableStock)) : MAX_QUANTITY;
  const selectedSizePriceObj = !hasVariants && selectedSize && Array.isArray(product?.sizePrices)
    ? product.sizePrices.find((sp) => String(sp.size || '').trim().toLowerCase() === String(selectedSize).trim().toLowerCase())
    : null;
  const hasDistinctSizePrices = useMemo(() => {
    const list = Array.isArray(product?.sizePrices) ? product.sizePrices : [];
    const prices = list.map((s) => Number(s.price)).filter((n) => n > 0);
    return prices.length > 0 && new Set([...prices, Number(product?.price)]).size > 1;
  }, [product?.sizePrices, product?.price]);

  // Photos to swipe through:
  // On initial page load (`!colorPicked`), keep the Main Photo (`product.image`) first.
  // Once the user picks a colour inside this page, immediately switch to that colour's photo!
  const views = useMemo(() => {
    if (!product) return [];
    if (selectedVariant) {
      return [...new Set([selectedVariant.image, ...(selectedVariant.gallery || [])].filter(Boolean))];
    }
    const extraGallery = Array.isArray(product.galleryImages) ? product.galleryImages : [];
    const colorPhotos = availableColors.map((c) => c.image).filter(Boolean);
    const photos = colorPicked && selectedColorObj?.image
      ? [selectedColorObj.image, product.image, ...extraGallery, ...colorPhotos]
      : [product.image, ...extraGallery, ...colorPhotos];
    return [...new Set(photos.filter(Boolean))];
  }, [product, selectedVariant, selectedColorObj, colorPicked, availableColors]);

  const isPantProduct = Boolean(
    product && /pant|trouser|chino|jeans|cargo/i.test(`${product.tag || ''} ${product.name || ''}`)
  );
  const has3dModel = Boolean(product && (product.hasModel3d || product.model3d || isPantProduct));
  const resolvedModelUrl = useMemo(() => {
    if (!product) return '';
    if (
      product.model3d &&
      (/^\/models\//i.test(product.model3d) || /^https?:\/\//i.test(product.model3d) || /^\/api\//i.test(product.model3d))
    ) {
      return product.model3d;
    }
    if (product.hasModel3d || (product.model3d && product.model3d.startsWith('data:'))) {
      return `${API.defaults.baseURL}/products/${product._id}/model`;
    }
    if (isPantProduct) {
      return '/models/DD_Pant_Rack_Boutique.glb';
    }
    return '';
  }, [product, isPantProduct]);

  // Keep the quantity within the chosen variant/cloth option's stock.
  useEffect(() => {
    if (!product) return;
    setQuantity((current) => Math.max(1, Math.min(current, availableStock !== null ? Math.max(1, availableStock) : MAX_QUANTITY)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, selectedVariant?._id, selectedColor, selectedSize]);

  const selectVariant = (variantId) => {
    const next = new URLSearchParams(searchParams);
    next.set('variant', String(variantId));
    setSearchParams(next, { replace: true }); // same page, no reload
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setProduct(null);

    API.get(`/products/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        setProduct(data);
        const requestedColor = searchParams.get('color');
        const colorsList = Array.isArray(data?.availableColors) ? data.availableColors : [];
        const matchedReq = requestedColor
          ? colorsList.find((c) => {
              const cn = String(c.name || '').toLowerCase().trim();
              const rq = requestedColor.toLowerCase().trim();
              return cn === rq || cn.includes(rq) || rq.includes(cn);
            })
          : null;
        if (matchedReq) {
          setSelectedColor(matchedReq.name);
          setColorPicked(true);
        } else {
          setColorPicked(false);
          setSelectedColor(colorsList.length > 0 ? (colorsList[0]?.name || '') : '');
        }
        setViewMode('photos');
        setSelectedSize(Array.isArray(data?.availableSizes) && data.availableSizes.length > 0 ? data.availableSizes[0] : '');
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error('Product details request failed:', err);
        setError(err.response?.data?.message || 'Product details could not be loaded. Please try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id, reloadKey]);

  const handleAddToCart = async () => {
    const targetProduct = product;
    const isCloth = targetProduct?.categoryName === 'DD Clothing';
    const customizationDefault = {
      recipientName: isCloth ? 'DD Clothing Order' : 'Birthday Star',
      birthdayDate: new Date().toISOString().split('T')[0],
      favoriteColor: selectedColor || (targetProduct?.price === 499 ? 'Purple' : 'Pink'),
      theme: isCloth ? (selectedSize ? `Size ${selectedSize}` : (targetProduct?.tag || 'DD Clothing')) : (targetProduct?.price === 499 ? 'Nostalgia' : 'Choco Party'),
      selectedSize: selectedSize || '',
      selectedColor: selectedColor || '',
      personalMessage: isCloth
        ? ([selectedSize && `Size: ${selectedSize}`, selectedColor && `Colour: ${selectedColor}`].filter(Boolean).join(' • ') || `Order for ${targetProduct?.name}`)
        : `Happy Birthday! Enjoy your ${targetProduct?.name} surprise!`
    };
    await addToCart(targetProduct, customizationDefault, quantity, selectedVariant);
  };

  const handleBuyNow = async () => {
    const targetProduct = product;
    const isCloth = targetProduct?.categoryName === 'DD Clothing';
    const customizationDefault = {
      recipientName: isCloth ? 'DD Clothing Order' : 'Birthday Star',
      birthdayDate: new Date().toISOString().split('T')[0],
      favoriteColor: selectedColor || (targetProduct?.price === 499 ? 'Purple' : 'Pink'),
      theme: isCloth ? (selectedSize ? `Size ${selectedSize}` : (targetProduct?.tag || 'DD Clothing')) : (targetProduct?.price === 499 ? 'Nostalgia' : 'Choco Party'),
      selectedSize: selectedSize || '',
      selectedColor: selectedColor || '',
      personalMessage: isCloth
        ? ([selectedSize && `Size: ${selectedSize}`, selectedColor && `Colour: ${selectedColor}`].filter(Boolean).join(' • ') || `Order for ${targetProduct?.name}`)
        : `Happy Birthday! Enjoy your ${targetProduct?.name} surprise!`
    };
    const sanitizedBuyNowProduct = sanitizeProduct(targetProduct);
    if (!selectedVariant && selectedColorObj?.image) {
      sanitizedBuyNowProduct.image = selectedColorObj.image;
    }
    const buyNowUnitPrice = selectedVariant
      ? variantPrice(targetProduct, selectedVariant)
      : (selectedSizePriceObj && Number(selectedSizePriceObj.price) > 0
          ? Number(selectedSizePriceObj.price)
          : (targetProduct.price || 499));
    const buyNowItem = {
      _id: `buynow_${Date.now()}`,
      product: sanitizedBuyNowProduct,
      customization: customizationDefault,
      quantity: quantity,
      unitPrice: buyNowUnitPrice,
      variant: toCartVariant(selectedVariant)
    };
    safeSetSessionItem('dd_buynow_item', buyNowItem);
    navigate('/checkout', { state: { isBuyNow: true } });
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8"><CardSkeleton /></div>;
  }

  if (error || !product) {
    return (
      <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-rose-600" role="alert">{error || 'Product unavailable.'}</p>
        <button onClick={() => setReloadKey((key) => key + 1)} className="font-semibold text-[#6D7AB2] hover:text-[#111111]">Retry</button>
        <Link to="/shop" className="text-sm font-medium text-neutral-600 hover:text-[#111111]">Back to products</Link>
      </div>
    );
  }

  const currentProduct = product;
  const isClothing = currentProduct.categoryName === 'DD Clothing';

  const handleRackPantSelect = (clickedColor) => {
    if (!clickedColor || !Array.isArray(currentProduct.availableColors) || currentProduct.availableColors.length === 0) return;
    const token = clickedColor.toLowerCase().trim();
    const matched = currentProduct.availableColors.find((c) => {
      const name = String(c.name || '').toLowerCase().trim();
      return name === token || name.includes(token) || token.includes(name);
    });
    if (!matched) return;
    setSelectedColor(matched.name);
    setColorPicked(true);
    if (Array.isArray(matched.sizeStocks) && matched.sizeStocks.length > 0) {
      const ok = matched.sizeStocks.some((s) => String(s.size).toLowerCase() === String(selectedSize).toLowerCase() && Number(s.stock) > 0);
      if (!ok) {
        const first = matched.sizeStocks.find((s) => Number(s.stock) > 0);
        if (first) setSelectedSize(first.size);
      }
    }
  };

  const isWishlisted = isInWishlist(currentProduct._id);
  const contents = currentProduct.contents || [];
  const price = selectedVariant
    ? variantPrice(currentProduct, selectedVariant)
    : (selectedSizePriceObj && Number(selectedSizePriceObj.price) > 0
        ? Number(selectedSizePriceObj.price)
        : (currentProduct.price || 499));
  const compareOriginalPrice = !selectedVariant && selectedSizePriceObj && Number(selectedSizePriceObj.originalPrice) > price
    ? Number(selectedSizePriceObj.originalPrice)
    : (Number(currentProduct.originalPrice) > price ? Number(currentProduct.originalPrice) : 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link to={isClothing ? '/clothing' : '/shop'} className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#111111] mb-2">
        <ArrowLeft className="w-4 h-4" /> {isClothing ? 'Back to DD Clothing' : 'Back to All Mystery Boxes'}
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 bg-white p-4 sm:p-8 rounded-3xl border border-neutral-200 shadow-[var(--shadow-sm)]">
        
        {/* Left Column: Product Image / 3D Boutique View & Highlights */}
        <div className="space-y-4">
          {has3dModel && resolvedModelUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded-2xl bg-[#FFF7FA] border border-[#F3BFD1]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode('photos')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                    viewMode === 'photos'
                      ? 'bg-[#111111] !text-white shadow-sm'
                      : 'text-neutral-700 hover:text-[#111111]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Photos
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                    viewMode === '3d'
                      ? 'bg-[#111111] !text-white shadow-sm'
                      : 'text-[#B03A6C] hover:bg-pink-100/70'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" /> 3D Boutique Rack (HDRI)
                </button>
              </div>
              <span className="text-[11px] font-medium text-neutral-500 pr-2">
                {viewMode === '3d' ? 'Tap pant colour on rack' : '360° 3D available'}
              </span>
            </div>
          )}

          {viewMode === '3d' && has3dModel && resolvedModelUrl ? (
            <div className="space-y-2">
              <Suspense
                fallback={
                  <div className="h-[390px] sm:h-[440px] rounded-3xl bg-[#1a1019] border border-[#E69CB6] flex flex-col items-center justify-center gap-2 text-pink-100 text-xs font-semibold">
                    <div className="w-8 h-8 rounded-full border-2 border-pink-400 border-t-transparent animate-spin" />
                    Loading 3D Boutique Showroom...
                  </div>
                }
              >
                <BoutiqueRack3DViewer
                  modelUrl={resolvedModelUrl}
                  activeColor={selectedColor}
                  onSelectPantColor={handleRackPantSelect}
                  heightClass="h-[390px] sm:h-[440px]"
                  title="DDMARKET"
                  priceLabel={`₹${price}`}
                  compact
                />
              </Suspense>
            </div>
          ) : (
            <ProductGallery
              images={views}
              alt={selectedVariant ? `${currentProduct.name} – ${selectedVariant.name}` : currentProduct.name}
              resetKey={selectedVariant?._id || (colorPicked ? `${currentProduct._id}-${selectedColor}` : currentProduct._id)}
              contain={isClothing}
            >
              {currentProduct.tag && (
                <span className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-white/95 border border-neutral-200 text-[#111111] font-semibold text-xs uppercase tracking-wider shadow-sm pointer-events-none">
                  {currentProduct.tag}
                </span>
              )}

              <button
                onClick={() => toggleWishlist(currentProduct._id)}
                className="absolute top-4 right-4 p-3 rounded-full bg-white/90 backdrop-blur-md border border-neutral-200 text-neutral-600 hover:text-rose-500 shadow-sm"
                title="Save to Wishlist"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'text-rose-500 fill-rose-500' : ''}`} />
              </button>
            </ProductGallery>
          )}

          {/* Highlights Checklist */}
          {currentProduct.highlights && currentProduct.highlights.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#F5F6F8] border border-neutral-200 space-y-2">
              <h4 className="text-xs font-semibold text-[#6D7AB2] uppercase tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Quality &amp; Guarantee Highlights
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {currentProduct.highlights.map((hl, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs text-neutral-700">
                    <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span className="font-medium">{hl}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Details & Complete "What's Inside?" Breakdown */}
        <div className="flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center gap-2 text-[#00B67A] mb-1.5 text-sm font-semibold">
              <div className="flex gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-[#00B67A]" />
                ))}
              </div>
              <span className="text-[#111111]">{currentProduct.rating || 4.9} / 5.0</span>
              <span className="text-neutral-400 font-normal">({currentProduct.numReviews || 128} reviews)</span>
            </div>

            <h1 className="text-3xl font-semibold text-[#111111] leading-tight">{currentProduct.name}</h1>
            {currentProduct.tagline && (
              <p className="text-sm font-medium text-[#6D7AB2] italic mt-1">"{currentProduct.tagline}"</p>
            )}

            <div className="flex items-center gap-4 mt-3 pb-4 border-b border-neutral-200">
              <span className="text-4xl font-bold text-[#111111]">₹{price}</span>
              {compareOriginalPrice > price && (
                <span className="text-lg text-neutral-400 line-through">₹{compareOriginalPrice}</span>
              )}
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                Full Online Payment
              </span>
            </div>

            {hasVariants && (
              <div className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-xs font-medium text-neutral-600">
                    {isClothing ? 'Size / Option:' : 'Option:'} <span className="text-[#111111] font-semibold">{selectedVariant?.name}</span>
                  </p>
                  <p
                    className={`text-xs font-semibold ${
                      isSelectedSoldOut ? 'text-rose-600' : availableStock <= 5 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                    aria-live="polite"
                  >
                    {isSelectedSoldOut ? 'Out of stock' : availableStock <= 5 ? `Only ${availableStock} left` : 'In stock'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose an option">
                  {currentProduct.variants.map((variant) => {
                    const isSelected = String(variant._id) === String(selectedVariant?._id);
                    const soldOut = !(variant.stock > 0);
                    return (
                      <button
                        key={variant._id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => selectVariant(variant._id)}
                        className={`flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                          isSelected
                            ? 'border-[#111111] bg-[#111111] text-white'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                        } ${soldOut ? 'opacity-60' : ''}`}
                      >
                        <OptimizedImage src={variant.image} alt="" sizes="32px" className="w-7 h-7 rounded-lg object-cover" />
                        <span className={soldOut ? 'line-through decoration-neutral-400' : ''}>{variant.name}</span>
                        {soldOut && <span className="text-[9px] font-bold uppercase text-rose-500">Sold out</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {Array.isArray(currentProduct.availableColors) && currentProduct.availableColors.length > 0 && (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-xs font-medium text-neutral-600">
                    Select Colour: <span className="text-[#111111] font-semibold">{selectedColor}</span>
                  </p>
                  {selectedColorObj && selectedColorObj.stock !== null && selectedColorObj.stock !== undefined && (
                    <span className={`text-xs font-semibold ${selectedColorObj.stock > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {selectedColorObj.stock > 0 ? `${selectedColorObj.stock} available in ${selectedColor}` : 'Out of stock'}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose a colour">
                  {currentProduct.availableColors.map((color) => {
                    const active = selectedColor === color.name;
                    const colOut = color.stock !== null && color.stock !== undefined && color.stock <= 0;
                    return (
                      <button
                        key={color.name}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setSelectedColor(color.name);
                          setColorPicked(true);
                          if (Array.isArray(color.sizeStocks) && color.sizeStocks.length > 0) {
                            const ok = color.sizeStocks.some((s) => String(s.size).toLowerCase() === String(selectedSize).toLowerCase() && Number(s.stock) > 0);
                            if (!ok) {
                              const first = color.sizeStocks.find((s) => Number(s.stock) > 0);
                              if (first) setSelectedSize(first.size);
                            }
                          }
                        }}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-semibold transition-all ${
                          active
                            ? 'border-[#111111] bg-[#111111] text-white'
                            : 'border-[#F3BFD1] bg-[#FFF7FA] text-neutral-700 hover:border-[#111111]'
                        } ${colOut ? 'opacity-50' : ''}`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                          style={{ backgroundColor: color.hex || '#111111' }}
                        />
                        {color.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!hasVariants && Array.isArray(currentProduct.availableSizes) && currentProduct.availableSizes.length > 0 && (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-xs font-medium text-neutral-600">
                    Select Size: <span className="text-[#111111] font-semibold">{selectedSize}</span>
                  </p>
                  {availableStock !== null && (
                    <p
                      className={`text-xs font-semibold ${
                        isSelectedSoldOut ? 'text-rose-600' : availableStock <= 5 ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                      aria-live="polite"
                    >
                      {isSelectedSoldOut ? 'Out of stock' : availableStock <= 5 ? `Only ${availableStock} left` : `${availableStock} in stock`}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose a size">
                  {currentProduct.availableSizes.map((sz) => {
                    const active = selectedSize === sz;
                    const szStock = getColorSizeStock(selectedColorObj, sz);
                    const out = szStock !== null && szStock <= 0;
                    const sp = (currentProduct.sizePrices || []).find((p) => String(p.size || '').trim().toLowerCase() === String(sz).trim().toLowerCase());
                    const szPrice = sp && Number(sp.price) > 0 ? Number(sp.price) : Number(currentProduct.price);
                    return (
                      <button
                        key={sz}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={out}
                        onClick={() => setSelectedSize(sz)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all ${
                          active
                            ? 'border-[#111111] bg-[#111111] text-white'
                            : 'border-[#F3BFD1] bg-[#FFF7FA] text-neutral-700 hover:border-[#111111]'
                        } ${out ? 'opacity-40 line-through cursor-not-allowed' : ''}`}
                      >
                        {sz}{hasDistinctSizePrices ? ` · ₹${szPrice}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-neutral-600 text-xs sm:text-sm leading-relaxed mt-4">
              {currentProduct.description}
            </p>

            {/* Special MrBeast Surprise callout banner for Choco Box */}
            {price === 199 && (
              <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3">
                <Sparkles className="w-8 h-8 text-amber-600 shrink-0" />
                <div>
                  <h4 className="font-bold text-amber-800 text-xs uppercase">Special Surprise Feature!</h4>
                  <p className="text-xs text-[#111111] font-semibold">Chance to Get MrBeast Chocolate inside your box!</p>
                  <p className="text-[10px] text-neutral-500 italic">Dispatched as a random surprise reward item in select boxes.</p>
                </div>
              </div>
            )}

            {/* Complete "What's Inside?" Section */}
            {!(hasVariants && contents.length === 0) && !(isClothing && contents.length === 0) && (
            <div className="mt-6 p-5 rounded-2xl bg-[#F5F6F8] border border-neutral-200 space-y-3">
              <div className="flex justify-between items-center pb-2 border-b border-neutral-200">
                <h3 className="text-sm font-semibold text-[#111111] flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#6D7AB2]" /> Complete Box Contents ("What's Inside?")
                </h3>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-neutral-200 text-neutral-700">
                  {contents.length} Items Included
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-700 max-h-60 overflow-y-auto pr-1">
                {contents.map((item, idx) => {
                  const isObj = typeof item === 'object' && item !== null;
                  const name = isObj ? item.name : item;
                  const img = isObj ? item.image : '';
                  const desc = isObj ? item.description : '';
                  const isMystery = isObj ? item.isMystery : false;

                  return (
                    <div key={idx} className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-neutral-200">
                      {img ? (
                        <OptimizedImage src={img} alt={name} className="w-9 h-9 rounded-lg object-cover shrink-0 border border-neutral-200" />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-[#F5F6F8] text-[#111111] font-bold text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                      )}
                      <div className="truncate">
                        <span className="font-semibold text-[#111111] block text-xs truncate">{name}</span>
                        {desc && <span className="text-[10px] text-neutral-500 block truncate">{desc}</span>}
                      </div>
                      {isMystery && (
                        <span className="ml-auto px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-semibold shrink-0">
                          Mystery
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            )}

          </div>

          {/* Quantity & Action Buttons (Add to Cart & Buy Now) */}
          <div className="pt-6 border-t border-neutral-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-neutral-700">Quantity:</label>
                <div className="flex items-center bg-[#F5F6F8] rounded-full border border-neutral-200">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-3.5 py-1.5 text-neutral-600 hover:text-[#111111] font-bold"
                  >
                    -
                  </button>
                  <span className="px-3 py-1.5 text-[#111111] font-bold text-sm">{quantity}</span>
                  <button
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    disabled={quantity >= maxQuantity}
                    className="px-3.5 py-1.5 text-neutral-600 hover:text-[#111111] font-bold disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>

              {!isClothing && (
                <Link
                  to={`/customize/${currentProduct._id}${selectedVariant ? `?variant=${selectedVariant._id}` : ''}`}
                  className="text-xs font-semibold text-[#6D7AB2] hover:text-[#111111] flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Customize Details →
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={handleAddToCart}
                disabled={isSelectedSoldOut}
                className="btn btn-secondary h-12 px-6 text-xs font-semibold uppercase tracking-wider disabled:opacity-40"
              >
                <ShoppingBag className="w-4 h-4" /> Add To Cart
              </button>

              <button
                onClick={handleBuyNow}
                disabled={isSelectedSoldOut}
                className="btn btn-primary h-12 px-6 text-xs font-semibold uppercase tracking-wider disabled:opacity-40"
              >
                <Zap className="w-4 h-4" /> {isSelectedSoldOut ? 'Out of Stock' : `Buy Now (₹${price * quantity})`}
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
