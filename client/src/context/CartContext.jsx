import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import API from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { safeSetLocalItem, safeGetLocalItem, sanitizeItem } from '../utils/storage';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [cartItems, setCartItems] = useState([]);
  const [couponApplied, setCouponApplied] = useState({ code: '', discountAmount: 0 });
  const [loading, setLoading] = useState(false);

  // Fetch user cart when logged in
  const fetchCart = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data } = await API.get('/cart');
      if (data && Array.isArray(data.items) && data.items.length > 0) {
        setCartItems(data.items);
        safeSetLocalItem('dd_guest_cart', data.items.map(sanitizeItem));
      }
    } catch (error) {
      console.warn('[Cart Fetch Notice] Backend unavailable, using local cart:', error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const localCart = safeGetLocalItem('dd_guest_cart');
    let initialCart = [];
    if (localCart) {
      try {
        initialCart = JSON.parse(localCart);
      } catch (e) {}
    }
    if (Array.isArray(initialCart) && initialCart.length > 0) {
      setCartItems(initialCart);
    }

    if (user) {
      fetchCart();
    }
  }, [user]);

  // `variant` is the chosen option of a variant product (null for individual products).
  const addToCart = async (product, customization, quantity = 1, variant = null) => {
    if (!product) return;
    const label = variant ? `${product.name || 'Mystery Box'} (${variant.name})` : (product.name || 'Mystery Box');

    const chosenColorName = customization?.selectedColor || customization?.favoriteColor || '';
    const colorImage = !variant && chosenColorName && Array.isArray(product.availableColors)
      ? (product.availableColors.find((c) => String(c.name || '').toLowerCase() === String(chosenColorName).toLowerCase())?.image || '')
      : '';

    const selectedSizeKey = String(customization?.selectedSize || '').trim().toLowerCase();
    const matchedSizePrice = !variant && selectedSizeKey && Array.isArray(product.sizePrices)
      ? product.sizePrices.find((sp) => String(sp.size || '').trim().toLowerCase() === selectedSizeKey)
      : null;
    const resolvedUnitPrice = variant
      ? (variant.effectivePrice || variant.price || product.price)
      : (matchedSizePrice && Number(matchedSizePrice.price) > 0 ? Number(matchedSizePrice.price) : (product.price || 499));

    const newItem = sanitizeItem({
      _id: `item_${Date.now()}`,
      product,
      customization,
      quantity,
      unitPrice: resolvedUnitPrice,
      variant,
      colorImage
    });

    if (user) {
      try {
        const { data } = await API.post('/cart/add', {
          productId: product._id,
          customization,
          quantity,
          ...(variant ? { variantId: variant._id } : {})
        });
        if (data && Array.isArray(data.items)) {
          setCartItems(data.items);
          safeSetLocalItem('dd_guest_cart', data.items.map(sanitizeItem));
          addToast(`Added ${label} to Cart!`);
          return { success: true };
        }
      } catch (error) {
        // The server refuses sold-out or invalid options: tell the customer instead of saving it locally.
        if (error.response && error.response.status < 500) {
          addToast(error.response.data?.message || 'Could not add this item to your cart', 'error');
          return { success: false };
        }
        console.warn('API cart/add endpoint notice, storing locally:', error.message);
      }
    }

    // Local state & storage fallback (works 100% whether user is logged in or guest)
    const currentList = Array.isArray(cartItems) ? cartItems : [];
    const updated = [...currentList, newItem];
    setCartItems(updated);
    safeSetLocalItem('dd_guest_cart', updated.map(sanitizeItem));
    addToast(`Added ${label} to Cart!`);
    return { success: true };
  };

  const updateQuantity = async (itemId, quantity) => {
    if (quantity < 1) return;
    const currentList = Array.isArray(cartItems) ? cartItems : [];
    const updated = currentList.map((item) =>
      item._id === itemId ? { ...item, quantity } : item
    );
    setCartItems(updated);
    safeSetLocalItem('dd_guest_cart', updated.map(sanitizeItem));

    if (user) {
      try {
        await API.put(`/cart/item/${itemId}`, { quantity });
      } catch (error) {
        console.warn('Backend update quantity notice:', error.message);
      }
    }
  };

  const removeFromCart = async (itemId) => {
    const currentList = Array.isArray(cartItems) ? cartItems : [];
    const updated = currentList.filter((item) => item._id !== itemId);
    setCartItems(updated);
    safeSetLocalItem('dd_guest_cart', updated.map(sanitizeItem));
    addToast('Item removed from cart', 'info');

    if (user) {
      try {
        await API.delete(`/cart/item/${itemId}`);
      } catch (error) {
        console.warn('Backend remove item notice:', error.message);
      }
    }
  };

  const clearCart = async () => {
    setCartItems([]);
    setCouponApplied({ code: '', discountAmount: 0 });
    localStorage.removeItem('dd_guest_cart');

    if (user) {
      try {
        await API.delete('/cart/clear');
      } catch (error) {
        console.warn('Backend clear cart notice:', error.message);
      }
    }
  };

  const applyCoupon = async (code) => {
    const currentList = Array.isArray(cartItems) ? cartItems : [];
    const subtotalVal = currentList.reduce((acc, item) => acc + (item.unitPrice || item.product?.price || 0) * item.quantity, 0);

    try {
      const { data } = await API.post('/coupons/validate', { code, orderAmount: subtotalVal });
      if (data.valid) {
        setCouponApplied({ code: data.code, discountAmount: data.calculatedDiscount });
        addToast(data.message);
        return { success: true };
      }
    } catch (error) {
      // Coupons are only valid when the server confirms them.
      addToast(error.response?.data?.message || 'Invalid Coupon Code', 'error');
      return { success: false };
    }
  };

  const safeCartItems = Array.isArray(cartItems) ? cartItems : [];
  const subtotal = safeCartItems.reduce((acc, item) => acc + (item.unitPrice || item.product?.price || 0) * item.quantity, 0);
  const deliveryFee = 0;
  const totalAmount = Math.max(0, subtotal - couponApplied.discountAmount);

  const value = useMemo(
    () => ({
      cartItems: safeCartItems,
      loading,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      applyCoupon,
      couponApplied,
      subtotal,
      deliveryFee,
      totalAmount
    }),
    [safeCartItems, loading, couponApplied, subtotal, deliveryFee, totalAmount]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => useContext(CartContext);
