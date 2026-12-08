// Helpers for "Multiple Products / Variants" products (e.g. one watch in four colours).

export const isVariantProduct = (product) =>
  product?.productType === 'VARIANT' && Array.isArray(product.variants) && product.variants.length > 0;

export const findVariant = (product, variantId) =>
  isVariantProduct(product) && variantId
    ? product.variants.find((variant) => String(variant._id) === String(variantId)) || null
    : null;

/** The default variant if it is in stock, otherwise the first in-stock one, otherwise the default. */
export const getDefaultVariant = (product) => {
  if (!isVariantProduct(product)) return null;
  const { variants } = product;
  const marked = variants.find((variant) => variant.isDefault);
  if (marked && marked.stock > 0) return marked;
  return variants.find((variant) => variant.stock > 0) || marked || variants[0];
};

export const variantPrice = (product, variant) =>
  Number(variant?.effectivePrice || variant?.price || product?.price || 0);

/** Lowest and highest price across variants, for "From ₹X" labels. */
export const priceRange = (product) => {
  if (!isVariantProduct(product)) return { min: product?.price || 0, max: product?.price || 0 };
  const prices = product.variants.map((variant) => variantPrice(product, variant));
  return { min: Math.min(...prices), max: Math.max(...prices) };
};

export const isSoldOut = (product) =>
  isVariantProduct(product) ? product.variants.every((variant) => !(variant.stock > 0)) : false;

/** The compact variant record stored with cart lines and buy-now items. */
export const toCartVariant = (variant) =>
  variant ? { _id: variant._id, name: variant.name, image: variant.image || '' } : null;
