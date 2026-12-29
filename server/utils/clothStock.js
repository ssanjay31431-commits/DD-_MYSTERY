const findColorEntry = (product, colorName) => {
  const colors = Array.isArray(product?.availableColors) ? product.availableColors : [];
  if (colors.length === 0) return null;
  if (!colorName) return null;
  const key = String(colorName).trim().toLowerCase();
  return colors.find((c) => String(c.name || '').trim().toLowerCase() === key) || null;
};

/**
 * Checks per-colour / per-size inventory for DD Clothing products that track stock per colour or size.
 * Returns `{ tracked: false }` for classic mystery boxes and legacy products without colour stock tracking.
 */
const checkClothOptionStock = (product, customization = {}) => {
  if (!product || product.productType === 'VARIANT') return { tracked: false };
  const colors = Array.isArray(product.availableColors) ? product.availableColors : [];
  const hasTrackedColors = colors.some(
    (c) => (Array.isArray(c.sizeStocks) && c.sizeStocks.length > 0) || (c.stock !== null && c.stock !== undefined)
  );
  if (!hasTrackedColors) return { tracked: false };

  const requestedColor = customization.selectedColor || customization.favoriteColor || '';
  const colorEntry = findColorEntry(product, requestedColor) || colors[0];
  if (!colorEntry) {
    return { tracked: true, error: `Please select an available colour for ${product.name}` };
  }

  const sizeStocks = Array.isArray(colorEntry.sizeStocks) ? colorEntry.sizeStocks : [];
  if (sizeStocks.length > 0) {
    const requestedSize = String(customization.selectedSize || '').trim();
    const sizeEntry = requestedSize
      ? sizeStocks.find((s) => String(s.size || '').trim().toLowerCase() === requestedSize.toLowerCase())
      : null;
    if (!sizeEntry) {
      return {
        tracked: true,
        error: `Please select an available size for ${product.name} (${colorEntry.name})`
      };
    }
    return {
      tracked: true,
      colorName: colorEntry.name,
      size: sizeEntry.size,
      available: Math.max(0, Number(sizeEntry.stock) || 0)
    };
  }

  if (colorEntry.stock !== null && colorEntry.stock !== undefined) {
    return {
      tracked: true,
      colorName: colorEntry.name,
      size: null,
      available: Math.max(0, Number(colorEntry.stock) || 0)
    };
  }

  return { tracked: false };
};

const computeTotalClothStock = (colors = []) => {
  if (!Array.isArray(colors) || colors.length === 0) return null;
  let hasTracked = false;
  let sum = 0;
  for (const c of colors) {
    if (Array.isArray(c.sizeStocks) && c.sizeStocks.length > 0) {
      hasTracked = true;
      sum += c.sizeStocks.reduce((acc, s) => acc + Math.max(0, Number(s.stock) || 0), 0);
    } else if (c.stock !== null && c.stock !== undefined && c.stock !== '') {
      hasTracked = true;
      sum += Math.max(0, Number(c.stock) || 0);
    }
  }
  return hasTracked ? sum : null;
};

/**
 * Deducts per-colour / per-size stock after a Cashfree payment is verified PAID.
 */
const deductClothStockForOrder = async (Product, orderItems = []) => {
  for (const item of orderItems) {
    if (item.variant?.variantId) continue; // variant products use reserveVariantStock
    const productId = item.product?._id || item.product;
    if (!productId) continue;
    const cust = item.customizationSnapshot || item.customization || {};
    const qty = Math.max(1, Number(item.quantity) || 1);

    const product = await Product.findById(productId);
    if (!product || product.productType === 'VARIANT') continue;

    const colors = Array.isArray(product.availableColors) ? product.availableColors : [];
    const requestedColor = cust.selectedColor || cust.favoriteColor || '';
    const colorEntry = findColorEntry(product, requestedColor);
    if (!colorEntry) continue;

    let changed = false;
    if (Array.isArray(colorEntry.sizeStocks) && colorEntry.sizeStocks.length > 0) {
      const requestedSize = String(cust.selectedSize || '').trim().toLowerCase();
      const sizeEntry = colorEntry.sizeStocks.find(
        (s) => String(s.size || '').trim().toLowerCase() === requestedSize
      );
      if (sizeEntry) {
        sizeEntry.stock = Math.max(0, (Number(sizeEntry.stock) || 0) - qty);
        colorEntry.stock = colorEntry.sizeStocks.reduce((acc, s) => acc + Math.max(0, Number(s.stock) || 0), 0);
        changed = true;
      }
    } else if (colorEntry.stock !== null && colorEntry.stock !== undefined) {
      colorEntry.stock = Math.max(0, (Number(colorEntry.stock) || 0) - qty);
      changed = true;
    }

    if (changed) {
      const total = computeTotalClothStock(product.availableColors);
      if (total !== null) product.stock = total;
      await product.save();
    }
  }
};

const resolveClothOptionPrice = (product, customization = {}) => {
  const basePrice = Number(product?.price) || 0;
  if (!product || product.productType === 'VARIANT') return basePrice;
  const sizePrices = Array.isArray(product.sizePrices) ? product.sizePrices : [];
  if (sizePrices.length === 0) return basePrice;

  const requestedSize = String(customization?.selectedSize || '').trim().toLowerCase();
  if (!requestedSize) return basePrice;

  const match = sizePrices.find((sp) => String(sp.size || '').trim().toLowerCase() === requestedSize);
  if (match && Number.isFinite(Number(match.price)) && Number(match.price) > 0) {
    return Number(match.price);
  }
  return basePrice;
};

module.exports = {
  checkClothOptionStock,
  computeTotalClothStock,
  deductClothStockForOrder,
  resolveClothOptionPrice
};
