const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { isObjectId } = require('../middleware/securityMiddleware');
const { checkClothOptionStock, resolveClothOptionPrice } = require('../utils/clothStock');

const MAX_CART_QUANTITY = 20;
const toQuantity = (value) => Math.min(MAX_CART_QUANTITY, Math.max(1, parseInt(value, 10) || 1));
const variantImageUrl = (req, productId, variantId) =>
  `${req.protocol}://${req.get('host')}/api/products/${productId}/image/variant/${variantId}`;

// @desc Get user cart
// @route GET /api/cart
const getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }
    res.json(cart);
  } catch (error) {
    next(error);
  }
};

// @desc Add item to cart (with customization)
// @route POST /api/cart/add
const addToCart = async (req, res) => {
  try {
    const { productId, customization, variantId } = req.body;
    const quantity = toQuantity(req.body.quantity);
    const product = isObjectId(String(productId || '')) ? await Product.findById(productId) : null;
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Variant products: the chosen option sets the price; the server never trusts a client price.
    let variant = null;
    if (product.productType === 'VARIANT') {
      variant = isObjectId(String(variantId || '')) ? product.variants.id(variantId) : null;
      if (!variant || variant.active === false) {
        return res.status(400).json({ message: 'Please choose an available option for this product' });
      }
      if (variant.stock < quantity) {
        return res.status(400).json({
          message: variant.stock > 0 ? `Only ${variant.stock} left in ${variant.name}` : `${variant.name} is out of stock`
        });
      }
    } else {
      const clothStock = checkClothOptionStock(product, customization);
      if (clothStock.tracked) {
        if (clothStock.error) {
          return res.status(400).json({ message: clothStock.error });
        }
        if (clothStock.available < quantity) {
          const desc = [clothStock.colorName, clothStock.size].filter(Boolean).join(' - ');
          return res.status(400).json({
            message: clothStock.available > 0 ? `Only ${clothStock.available} left in ${desc}` : `${desc} is out of stock`
          });
        }
      }
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    let colorImage = '';
    if (!variant && Array.isArray(product.availableColors) && product.availableColors.length > 0) {
      const requestedColor = String(customization?.selectedColor || customization?.favoriteColor || '').trim().toLowerCase();
      const idx = requestedColor
        ? product.availableColors.findIndex((c) => String(c.name || '').trim().toLowerCase() === requestedColor)
        : -1;
      if (idx >= 0 && (product.availableColors[idx]?.hasImage || product.availableColors[idx]?.image)) {
        colorImage = `${req.protocol}://${req.get('host')}/api/products/${product._id}/image/color/${idx}`;
      }
    }

    cart.items.push({
      product: product._id,
      customization,
      quantity,
      unitPrice: variant && variant.price > 0 ? variant.price : resolveClothOptionPrice(product, customization),
      ...(colorImage ? { colorImage } : {}),
      ...(variant ? {
        variantId: variant._id,
        variantName: variant.name,
        variantImage: variantImageUrl(req, product._id, variant._id)
      } : {})
    });

    await cart.save();
    const updatedCart = await Cart.findById(cart._id).populate('items.product');
    res.status(201).json(updatedCart);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Update cart item quantity / customization
// @route PUT /api/cart/item/:itemId
const updateCartItem = async (req, res) => {
  try {
    const { quantity, customization } = req.body;
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    const itemIndex = cart.items.findIndex((item) => item._id.toString() === req.params.itemId);
    if (itemIndex > -1) {
      if (quantity !== undefined) {
        cart.items[itemIndex].quantity = toQuantity(quantity);
      }
      if (customization !== undefined) {
        cart.items[itemIndex].customization = {
          ...cart.items[itemIndex].customization,
          ...customization
        };
      }
      await cart.save();
      const updatedCart = await Cart.findById(cart._id).populate('items.product');
      return res.json(updatedCart);
    } else {
      return res.status(404).json({ message: 'Cart item not found' });
    }
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Remove item from cart
// @route DELETE /api/cart/item/:itemId
const removeCartItem = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id });
    if (cart) {
      cart.items = cart.items.filter((item) => item._id.toString() !== req.params.itemId);
      await cart.save();
      const updatedCart = await Cart.findById(cart._id).populate('items.product');
      res.json(updatedCart);
    } else {
      res.status(404).json({ message: 'Cart not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Clear user cart
// @route DELETE /api/cart/clear
const clearCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id });
    if (cart) {
      cart.items = [];
      cart.couponApplied = { code: '', discountAmount: 0 };
      await cart.save();
      res.json({ message: 'Cart cleared', items: [] });
    } else {
      res.status(404).json({ message: 'Cart not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getCart, addToCart, updateCartItem, removeCartItem, clearCart };
