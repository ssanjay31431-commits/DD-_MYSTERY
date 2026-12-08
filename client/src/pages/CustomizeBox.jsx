import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, Gift, Check, Palette, Heart, Calendar, User, MessageSquare, ShieldAlert, ShoppingBag, Zap } from 'lucide-react';
import API from '../services/api';
import { LiveBoxPreview } from '../components/customization/LiveBoxPreview';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { safeSetSessionItem, sanitizeProduct } from '../utils/storage';
import { isVariantProduct, findVariant, getDefaultVariant, variantPrice, toCartVariant } from '../utils/variants';

export const CustomizeBox = () => {
  const { productId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { addToast } = useToast();

  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  // Variant products: keep the option chosen on the product page (?variant=), or the default.
  const [selectedVariantId, setSelectedVariantId] = useState(searchParams.get('variant') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // Form State
  const [recipientName, setRecipientName] = useState('Rahul');
  const [birthdayDate, setBirthdayDate] = useState('2026-08-25');
  const [age, setAge] = useState(21);
  const [gender, setGender] = useState('Male');
  const [favoriteColor, setFavoriteColor] = useState('Purple');
  const [theme, setTheme] = useState(searchParams.get('theme') || 'Anime');
  const [personalMessage, setPersonalMessage] = useState('Happy Birthday Rahul! Have an amazing year ahead!');
  const [giftPreferences, setGiftPreferences] = useState('Loves action collectibles & chocolates');
  const [thingsToAvoid, setThingsToAvoid] = useState('No nuts or peanuts');
  const [photoUrl, setPhotoUrl] = useState('');
  const [quantity, setQuantity] = useState(1);

  const favoriteColors = ['Pink', 'Purple', 'Blue', 'Black', 'Red', 'Green', 'Yellow', 'Custom'];
  const themesList = [
    'Marvel', 'WWE', 'Anime', 'BGMI', 'Hot Wheels', 'Shinchan',
    'Barbie', 'Gaming', 'Football', 'Cute', 'Luxury', 'Custom'
  ];

  const selectedVariant = isVariantProduct(selectedProduct)
    ? (findVariant(selectedProduct, selectedVariantId) || getDefaultVariant(selectedProduct))
    : null;
  const variantSoldOut = Boolean(selectedVariant) && !(selectedVariant.stock > 0);
  const unitPrice = selectedVariant ? variantPrice(selectedProduct, selectedVariant) : (selectedProduct?.price || 499);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const fetchProducts = async () => {
      try {
        const { data } = await API.get('/products', {
          params: { limit: 48 },
          signal: controller.signal
        });
        const list = Array.isArray(data) ? data : data.products || [];
        let selected = productId && productId !== 'default'
          ? list.find((product) => product._id === productId || product.price === Number(productId))
          : list[0];

        if (!selected && productId && productId !== 'default') {
          const productResponse = await API.get(`/products/${productId}`, { signal: controller.signal });
          selected = productResponse.data;
          list.unshift(selected);
        }

        if (controller.signal.aborted) return;
        setProducts(list);
        setSelectedProduct(selected || null);
        if (!selected) setError('No products are currently available.');
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Customize product request failed:', err);
        setError(err.response?.data?.message || 'Product options could not be loaded. Please try again.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchProducts();
    return () => controller.abort();
  }, [productId, reloadKey]);

  const handleAddToCart = async (e) => {
    e.preventDefault();
    if (!recipientName) {
      addToast("Please enter the birthday person's name", 'error');
      return;
    }

    const customizationObj = {
      recipientName,
      birthdayDate,
      age: Number(age),
      gender,
      favoriteColor,
      theme,
      personalMessage,
      giftPreferences,
      thingsToAvoid,
      photoUrl,
      quantity
    };

    const result = await addToCart(selectedProduct, customizationObj, quantity, selectedVariant);
    if (result && result.success === false) return;
    navigate('/cart');
  };

  const handleBuyNow = (e) => {
    e.preventDefault();
    if (!recipientName) {
      addToast("Please enter the birthday person's name", 'error');
      return;
    }

    const customizationObj = {
      recipientName,
      birthdayDate,
      age: Number(age),
      gender,
      favoriteColor,
      theme,
      personalMessage,
      giftPreferences,
      thingsToAvoid,
      photoUrl,
      quantity
    };

    const buyNowItem = {
      _id: `buynow_${Date.now()}`,
      product: sanitizeProduct(selectedProduct),
      customization: customizationObj,
      quantity,
      unitPrice: selectedVariant ? variantPrice(selectedProduct, selectedVariant) : (selectedProduct?.price || 499),
      variant: toCartVariant(selectedVariant)
    };

    safeSetSessionItem('dd_buynow_item', buyNowItem);
    navigate('/checkout', { state: { isBuyNow: true } });
  };

  if (loading) {
    return <div className="min-h-[40vh] flex items-center justify-center text-sm font-bold text-slate-300">Loading product options...</div>;
  }

  if (error || !selectedProduct) {
    return (
      <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-rose-300" role="alert">{error || 'Product unavailable.'}</p>
        <button onClick={() => setReloadKey((key) => key + 1)} className="font-bold text-pink-300 hover:text-white">Retry</button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <span className="text-xs font-black text-pink-400 uppercase tracking-widest inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20">
          <Sparkles className="w-3.5 h-3.5" /> Interactive Customization Studio
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white font-display">
          Customize Your Mystery Box
        </h1>
        <p className="text-slate-400 text-sm">
          Tailor every detail for an unforgettable birthday surprise! Watch your box preview update in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Live Interactive Box Preview Sticky Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="glass-panel p-6 rounded-3xl border border-purple-500/30">
            <LiveBoxPreview
              recipientName={recipientName}
              birthdayDate={birthdayDate}
              age={age}
              favoriteColor={favoriteColor}
              theme={theme}
              personalMessage={personalMessage}
              boxName={selectedProduct?.name || 'Standard Birthday Box'}
            />

            {/* Box Tier Selector */}
            <div className="mt-6 pt-6 border-t border-slate-800">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
                Select Mystery Box Budget Tier:
              </label>
              <div className="grid grid-cols-1 xs:grid-cols-3 gap-2">
                {products.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => { setSelectedProduct(p); setSelectedVariantId(''); }}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      selectedProduct?._id === p._id
                        ? 'bg-pink-500/20 border-pink-500 text-white shadow-lg'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-purple-500/40'
                    }`}
                  >
                    <span className="block text-xs font-bold truncate">{p.name ? p.name.split(' ')[0] : 'Box'}</span>
                    <span className="block text-sm font-black text-pink-400 mt-0.5">₹{p.price}</span>
                  </button>
                ))}
              </div>

              {isVariantProduct(selectedProduct) && (
                <div className="mt-4">
                  <label htmlFor="customize-variant" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Option:
                  </label>
                  <select
                    id="customize-variant"
                    value={selectedVariant?._id || ''}
                    onChange={(e) => setSelectedVariantId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm"
                  >
                    {selectedProduct.variants.map((variant) => (
                      <option key={variant._id} value={variant._id} disabled={!(variant.stock > 0)}>
                        {variant.name} – ₹{variantPrice(selectedProduct, variant)}{variant.stock > 0 ? '' : ' (sold out)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Customization Options Form */}
        <div className="lg:col-span-7">
          <form onSubmit={handleAddToCart} className="glass-panel p-4 sm:p-8 rounded-3xl border border-purple-500/30 space-y-6">
            
            {/* Step 1: Recipient Basics */}
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-pink-400 mb-4 flex items-center gap-2">
                <User className="w-4 h-4" /> 1. Birthday Person's Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient's Name *</label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. Rahul"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Birthday Date *</label>
                  <input
                    type="date"
                    required
                    value={birthdayDate}
                    onChange={(e) => setBirthdayDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Age Turning</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Recipient Gender / Type</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Kid Boy">Kid Boy</option>
                    <option value="Kid Girl">Kid Girl</option>
                    <option value="Unspecified">Unspecified / Unisex</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Colors & Themes */}
            <div className="pt-4 border-t border-slate-800">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-purple-400 mb-4 flex items-center gap-2">
                <Palette className="w-4 h-4" /> 2. Pick Theme & Favorite Color
              </h3>

              {/* Color Grid */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-300 mb-2">Favorite Color:</label>
                <div className="flex flex-wrap gap-2">
                  {favoriteColors.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setFavoriteColor(col)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        favoriteColor === col
                          ? 'bg-purple-600 text-white border-pink-400 shadow-md ring-2 ring-pink-500/30'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme Grid */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">Select Theme:</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {themesList.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`p-2.5 rounded-xl text-xs font-bold border text-center transition-all ${
                        theme === t
                          ? 'bg-[#7C5CFF] hover:bg-[#8D71FF] transition-colors text-white border-pink-300 shadow-lg'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 3: Birthday Message & Preferences */}
            <div className="pt-4 border-t border-slate-800 space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <MessageSquare className="w-4 h-4" /> 3. Personal Message & Preferences
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Personal Birthday Message (Printed inside box card)</label>
                <textarea
                  rows="3"
                  value={personalMessage}
                  onChange={(e) => setPersonalMessage(e.target.value)}
                  placeholder="e.g. Happy Birthday Rahul! Have an amazing year ahead!"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Gift Preferences / Likes</label>
                  <input
                    type="text"
                    value={giftPreferences}
                    onChange={(e) => setGiftPreferences(e.target.value)}
                    placeholder="e.g. Loves anime keychains, dark chocolates"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Things to Avoid (Allergies, dislike)</label>
                  <input
                    type="text"
                    value={thingsToAvoid}
                    onChange={(e) => setThingsToAvoid(e.target.value)}
                    placeholder="e.g. No nut chocolates, no pink items"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Photo URL for Framed Keepsake (Optional)</label>
                <input
                  type="url"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/... or Cloudinary image link"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Quantity & Action Buttons */}
            <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold text-slate-300">Quantity:</label>
                <div className="flex items-center bg-slate-900 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-3 py-1.5 text-slate-400 hover:text-white font-bold"
                  >
                    -
                  </button>
                  <span className="px-3 py-1.5 text-white font-bold text-sm">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(quantity + 1)}
                    className="px-3 py-1.5 text-slate-400 hover:text-white font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
                <button
                  type="submit"
                  disabled={variantSoldOut}
                  className="disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3.5 rounded-xl bg-slate-900 border border-purple-500/40 text-slate-200 hover:text-white hover:border-purple-500 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                >
                  <ShoppingBag className="w-4 h-4" /> Add To Cart
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={variantSoldOut}
                  className="disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 px-6 py-3.5 rounded-xl bg-[#7C5CFF] hover:bg-[#8D71FF] transition-colors text-white font-black text-xs uppercase tracking-wider shadow-xl shadow-black/30 hover:scale-105 transition-all flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4 fill-white" /> {variantSoldOut ? 'Out of Stock' : `Buy Now (₹${unitPrice * quantity})`}
                </button>
              </div>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
};
