import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2, Edit3, ArrowRight, Tag, Sparkles, ShieldCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { EmptyState } from '../components/common/EmptyState';
import API from '../services/api';

export const CartPage = () => {
  const { cartItems, updateQuantity, removeFromCart, couponApplied, applyCoupon, subtotal, deliveryFee, totalAmount } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [settings, setSettings] = useState({ codAdvanceType: 'percentage', codAdvanceValue: 20 });
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await API.get('/settings');
        setSettings(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchSettings();
  }, []);

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (!couponInput) return;
    applyCoupon(couponInput);
  };

  let advanceRequired = 0;
  if (settings.codAdvanceType === 'percentage') {
    advanceRequired = Math.round((totalAmount * (settings.codAdvanceValue / 100)) * 100) / 100;
  } else {
    advanceRequired = Math.min(totalAmount, settings.codAdvanceValue);
  }
  const remainingBalance = Math.round((totalAmount - advanceRequired) * 100) / 100;

  if (cartItems.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16">
        <EmptyState
          title="Your Shopping Cart is Empty"
          description="You haven't added any mystery boxes to your cart yet!"
          icon={ShoppingBag}
          actionText="Explore Mystery Boxes"
          actionLink="/shop"
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-[#F5F6F8] border border-neutral-200 text-[#111111] flex items-center justify-center">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-3xl font-semibold text-[#111111]">Your Cart</h1>
          <p className="text-xs text-neutral-500">Review your selected mystery boxes before proceeding to checkout.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        <div className="lg:col-span-8 space-y-4">
          {cartItems.map((item) => {
            const product = item.product || {};
            const customization = item.customization || {};
            // Server cart lines carry variantId/variantName/variantImage; local ones carry `variant`.
            const variant = item.variant?._id
              ? item.variant
              : item.variantId ? { _id: item.variantId, name: item.variantName, image: item.variantImage } : null;
            const colorObj = !variant && customization.selectedColor && Array.isArray(product.availableColors)
              ? product.availableColors.find((c) => String(c.name || '').toLowerCase() === String(customization.selectedColor).toLowerCase())
              : null;
            const itemImg = variant?.image || item.colorImage || colorObj?.image || product.image || 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=300&q=80';

            return (
              <div key={item._id} className="bg-white p-4 sm:p-6 rounded-2xl border border-neutral-200 shadow-[var(--shadow-sm)] flex flex-col sm:flex-row gap-4 sm:gap-6 items-start sm:items-center justify-between">
                
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <img
                    src={itemImg}
                    alt={variant ? `${product.name} – ${variant.name}` : product.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-contain bg-[#FFF7FA] border border-neutral-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-semibold text-[#111111] text-sm sm:text-base truncate">{product.name || 'Mystery Box'}</h3>
                    {variant?.name && (
                      <p className="text-xs font-semibold text-neutral-700">Option: {variant.name}</p>
                    )}
                    {(customization.selectedSize || customization.selectedColor) ? (
                      <p className="text-xs text-[#B03A6C] font-semibold truncate">
                        {[
                          customization.selectedSize && `Size: ${customization.selectedSize}`,
                          customization.selectedColor && `Colour: ${customization.selectedColor}`
                        ].filter(Boolean).join(' • ')}
                      </p>
                    ) : (
                      <p className="text-xs text-[#6D7AB2] font-semibold truncate">
                        For: {customization.recipientName || 'Recipient'} • Theme: {customization.theme || 'Nostalgia'}
                      </p>
                    )}

                    {/* What's Inside brief summary */}
                    {product.contents && product.contents.length > 0 && (
                      <p className="text-[11px] text-neutral-500 mt-1 line-clamp-1">
                        Includes: {product.contents.slice(0, 3).map((content) => (typeof content === 'object' ? content?.name : content)).filter(Boolean).join(', ')}...
                      </p>
                    )}

                    <Link
                      to={`/product/${product._id || 'default'}${variant?._id ? `?variant=${variant._id}` : ''}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D7AB2] hover:text-[#111111] mt-1.5"
                    >
                      <Edit3 className="w-3 h-3" /> View Box Details
                    </Link>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-6 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-neutral-200">
                  <div className="flex items-center bg-[#F5F6F8] rounded-full border border-neutral-200">
                    <button
                      onClick={() => updateQuantity(item._id, item.quantity - 1)}
                      className="px-3 py-1.5 text-neutral-600 hover:text-[#111111] font-bold"
                    >
                      -
                    </button>
                    <span className="px-3 py-1.5 text-[#111111] font-bold text-sm">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item._id, item.quantity + 1)}
                      className="px-3 py-1.5 text-neutral-600 hover:text-[#111111] font-bold"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right">
                    <span className="block text-lg font-bold text-[#111111]">
                      ₹{(item.unitPrice || product.price || 0) * item.quantity}
                    </span>
                    <span className="text-[10px] text-neutral-500">₹{item.unitPrice || product.price} each</span>
                  </div>

                  <button
                    onClick={() => removeFromCart(item._id)}
                    className="p-2 rounded-xl text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Remove Item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

              </div>
            );
          })}

          <div className="flex justify-between items-center pt-2">
            <Link to="/shop" className="text-xs font-semibold text-neutral-500 hover:text-[#111111]">
              ← Continue Shopping
            </Link>
          </div>
        </div>

        <div className="lg:col-span-4">
          <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-[var(--shadow-sm)] space-y-6">
            <h3 className="text-lg font-semibold text-[#111111] border-b border-neutral-200 pb-4">
              Order Summary
            </h3>

            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#6D7AB2]" /> Apply Coupon Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. FIRSTORDER10"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className="input px-3 py-2 text-xs uppercase"
                />
                <button
                  type="submit"
                  className="btn btn-primary px-4 py-2 text-xs uppercase"
                >
                  Apply
                </button>
              </div>

              {couponApplied.code && (
                <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1 pt-1">
                  <Sparkles className="w-3.5 h-3.5" /> Coupon '{couponApplied.code}' Applied! (-₹{couponApplied.discountAmount})
                </p>
              )}
            </form>

            <div className="space-y-3 text-xs border-t border-neutral-200 pt-4">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-semibold text-[#111111]">₹{subtotal}</span>
              </div>

              {couponApplied.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon Discount</span>
                  <span>-₹{couponApplied.discountAmount}</span>
                </div>
              )}

              <div className="flex justify-between text-base font-bold text-[#111111] border-t border-neutral-200 pt-3">
                <span>Total Order Value</span>
                <span>₹{totalAmount}</span>
              </div>
              
              {/* Full Online Payment Breakdown Box */}
              <div className="p-4 rounded-2xl bg-[#F5F6F8] border border-neutral-200 space-y-1.5 mt-4">
                <span className="text-[11px] font-semibold text-[#6D7AB2] uppercase tracking-wider block flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Full Payment Only
                </span>
                
                <div className="flex justify-between text-xs text-emerald-700 font-bold">
                  <span>Total Amount Payable Online:</span>
                  <span>₹{totalAmount}</span>
                </div>

                <p className="text-[10px] text-neutral-500 italic pt-1">
                  Complete ₹{totalAmount} full payment online at checkout to confirm your order.
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate('/checkout')}
              className="w-full py-4 btn btn-primary font-semibold text-sm uppercase tracking-wider flex items-center justify-center gap-2"
            >
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
