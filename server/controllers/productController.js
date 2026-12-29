const Product = require('../models/Product');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { computeTotalClothStock } = require('../utils/clothStock');
const PUBLIC_MODELS_DIR = path.resolve(__dirname, '../public_models');
const PRODUCT_QUERY_MAX_TIME_MS = 5000;
const MAX_PRODUCT_PAGE_SIZE = 48;
const IMAGE_CHUNK_SIZE = 256 * 1024;
const MAX_IMAGE_SOURCE_SIZE = 12 * 1024 * 1024;
const PRODUCT_IMAGE_WIDTHS = new Set([320, 640, 960]);
const DEFAULT_PRODUCT_IMAGE_WIDTH = 640;
const PRODUCT_RESPONSE_FIELDS = [
  'name', 'slug', 'price', 'originalPrice', 'tag', 'tagline', 'description',
  'fullDescription', 'contents._id', 'contents.name', 'contents.description',
  'contents.quantity', 'contents.category', 'contents.isMystery', 'contents.sortOrder',
  'contents.active', 'highlights', 'features', 'categoryName', 'status',
  'isFeatured', 'stock', 'rating', 'numReviews', 'createdAt', 'updatedAt',
  'sku', 'weight', 'deliveryCharge', 'advanceAmount',
  // Variant data without the (large) image strings; images are served by URL.
  'productType', 'variants._id', 'variants.name', 'variants.price', 'variants.stock',
  'variants.sku', 'variants.isDefault', 'variants.sortOrder', 'variants.active',
  'availableSizes', 'sizePrices', 'availableColors.name', 'availableColors.hex', 'availableColors.hasImage', 'availableColors.stock', 'availableColors.sizeStocks',
  'galleryCount', 'variants.galleryCount', 'hasModel3d'
].join(' ');

const MAX_VARIANTS = 30;
const MAX_CLOTH_OPTIONS = 24;
const MAX_GALLERY_IMAGES = 8;
// MongoDB documents are capped at 16 MB; keep all inline images of one product well below it.
const MAX_TOTAL_IMAGE_BYTES = 14 * 1024 * 1024;
const MAX_VARIANT_STOCK = 1000000;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeAvailableSizes = (input) => {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const sizes = [];
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().slice(0, 32);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    sizes.push(cleaned);
    if (sizes.length >= MAX_CLOTH_OPTIONS) break;
  }
  return sizes;
};

const normalizeSizePrices = (input) => {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const entries = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const size = typeof raw.size === 'string' ? raw.size.trim().slice(0, 32) : '';
    if (!size) continue;
    const key = size.toLowerCase();
    if (seen.has(key)) continue;
    const price = Number(raw.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    seen.add(key);
    const orig = raw.originalPrice !== undefined && raw.originalPrice !== null && raw.originalPrice !== ''
      ? Number(raw.originalPrice)
      : null;
    entries.push({
      size,
      price,
      originalPrice: Number.isFinite(orig) && orig > 0 ? orig : null
    });
    if (entries.length >= MAX_CLOTH_OPTIONS) break;
  }
  return entries;
};

const normalizeAvailableColors = (input, existingProduct = null) => {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const colors = [];
  const existingColors = Array.isArray(existingProduct?.availableColors) ? existingProduct.availableColors : [];
  const productId = existingProduct?._id ? String(existingProduct._id) : '';

  for (const raw of input) {
    const rawName = typeof raw === 'string' ? raw : raw?.name;
    if (typeof rawName !== 'string') continue;
    const name = rawName.trim().slice(0, 40);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const hexRaw = typeof raw === 'object' && typeof raw?.hex === 'string' ? raw.hex.trim() : '';
    const hex = /^#[0-9a-fA-F]{3,8}$/.test(hexRaw) ? hexRaw : '#111111';

    let image = typeof raw === 'object' && typeof raw?.image === 'string' ? raw.image.trim() : '';
    if (image && productId) {
      try {
        const pathname = new URL(image, 'http://localhost').pathname;
        const colorMatch = new RegExp(`^/api/products/${productId}/image/color/(\\d+)$`).exec(pathname);
        if (colorMatch) {
          image = existingColors[Number(colorMatch[1])]?.image || '';
        } else {
          const galleryMatch = new RegExp(`^/api/products/${productId}/image/gallery/(\\d+)$`).exec(pathname);
          if (galleryMatch) {
            image = existingProduct.galleryImages?.[Number(galleryMatch[1])] || '';
          } else if (pathname === `/api/products/${productId}/image`) {
            image = existingProduct.image || '';
          }
        }
      } catch {
        // leave image as provided; validateImageSource checks it next
      }
    }

    const sizeStocks = [];
    if (typeof raw === 'object' && Array.isArray(raw?.sizeStocks)) {
      const seenSizes = new Set();
      for (const entry of raw.sizeStocks) {
        const sizeLabel = typeof entry?.size === 'string' ? entry.size.trim().slice(0, 32) : '';
        if (!sizeLabel) continue;
        const sizeKey = sizeLabel.toLowerCase();
        if (seenSizes.has(sizeKey)) continue;
        seenSizes.add(sizeKey);
        const qty = Math.max(0, Math.min(MAX_VARIANT_STOCK, parseInt(entry.stock, 10) || 0));
        sizeStocks.push({ size: sizeLabel, stock: qty });
        if (sizeStocks.length >= MAX_CLOTH_OPTIONS) break;
      }
    }

    let colorStock = null;
    if (sizeStocks.length > 0) {
      colorStock = sizeStocks.reduce((sum, entry) => sum + entry.stock, 0);
    } else if (typeof raw === 'object' && raw?.stock !== undefined && raw?.stock !== null && raw?.stock !== '') {
      colorStock = Math.max(0, Math.min(MAX_VARIANT_STOCK, parseInt(raw.stock, 10) || 0));
    }

    colors.push({ name, hex, image, hasImage: Boolean(image), stock: colorStock, sizeStocks });
    if (colors.length >= MAX_CLOTH_OPTIONS) break;
  }
  return colors;
};

const serializeAvailableColors = (colors, baseImageUrl) => {
  if (!Array.isArray(colors)) return [];
  return colors.map((color, index) => ({
    name: color.name,
    hex: color.hex || '#111111',
    image: (color.hasImage || Boolean(color.image)) ? `${baseImageUrl}/color/${index}` : '',
    stock: color.stock ?? null,
    sizeStocks: Array.isArray(color.sizeStocks)
      ? color.sizeStocks.map((s) => ({ size: s.size, stock: Math.max(0, Number(s.stock) || 0) }))
      : []
  }));
};

const getImageUrl = (req, productId, itemId, kind = 'content') => {
  const itemPath = itemId ? `/${kind}/${itemId}` : '';
  return `${req.protocol}://${req.get('host')}/api/products/${productId}/image${itemPath}`;
};

const serializeProduct = (product, req) => {
  const result = product.toObject ? product.toObject() : { ...product };
  result.image = getImageUrl(req, result._id);
  if (Array.isArray(result.contents)) {
    result.contents = result.contents.map((content) => ({
      ...content,
      image: getImageUrl(req, result._id, content._id)
    }));
  }

  const base = `${req.protocol}://${req.get('host')}/api/products/${result._id}/image`;
  const galleryUrls = (count, prefix) => Array.from({ length: Math.max(0, Number(count) || 0) }, (_, index) => `${prefix}/gallery/${index}`);
  result.galleryImages = galleryUrls(result.galleryCount, base);
  delete result.galleryCount;

  result.productType = result.productType === 'VARIANT' ? 'VARIANT' : 'SINGLE';
  result.hasModel3d = Boolean(result.hasModel3d || result.model3d);
  result.model3d = result.hasModel3d ? `${req.protocol}://${req.get('host')}/api/products/${result._id}/model` : '';
  if (result.productType === 'VARIANT') {
    result.variants = (result.variants || [])
      .filter((variant) => variant.active !== false)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .map((variant) => ({
        _id: variant._id,
        name: variant.name,
        price: Number.isFinite(variant.price) && variant.price > 0 ? variant.price : null,
        effectivePrice: Number.isFinite(variant.price) && variant.price > 0 ? variant.price : result.price,
        stock: Math.max(0, Number(variant.stock) || 0),
        inStock: (Number(variant.stock) || 0) > 0,
        sku: variant.sku || '',
        isDefault: Boolean(variant.isDefault),
        sortOrder: variant.sortOrder || 0,
        image: getImageUrl(req, result._id, variant._id, 'variant'),
        gallery: galleryUrls(variant.galleryCount, `${base}/variant/${variant._id}`)
      }));
    result.availableSizes = Array.isArray(result.availableSizes) ? result.availableSizes : [];
    result.sizePrices = Array.isArray(result.sizePrices) ? result.sizePrices : [];
    result.availableColors = serializeAvailableColors(result.availableColors, base);
    // The listing's stock is the total across variants.
    result.stock = result.variants.reduce((sum, variant) => sum + variant.stock, 0);
  } else {
    result.availableSizes = Array.isArray(result.availableSizes) ? result.availableSizes : [];
    result.sizePrices = Array.isArray(result.sizePrices) ? result.sizePrices : [];
    result.availableColors = serializeAvailableColors(result.availableColors, base);
    result.variants = [];
  }
  return result;
};

/* Uploaded product images: raster formats only, verified by their actual bytes.
   SVG is refused because it can carry scripts. Remote images must be https. */
const ALLOWED_IMAGE_SIGNATURES = {
  'image/png': (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/jpeg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/jpg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/gif': (b) => b.length > 6 && b.toString('ascii', 0, 4) === 'GIF8',
  'image/webp': (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
};

const validateImageSource = (value) => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return 'Image must be a URL or an uploaded image';

  const dataUri = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (dataUri) {
    const mimeType = dataUri[1].toLowerCase();
    const check = ALLOWED_IMAGE_SIGNATURES[mimeType];
    if (!check) return 'Only PNG, JPEG, WebP or GIF images can be uploaded';
    if (value.length > MAX_IMAGE_SOURCE_SIZE) return 'Product image exceeds the supported size';
    const head = Buffer.from(dataUri[2].slice(0, 64), 'base64');
    if (!check(head)) return 'The uploaded file is not a valid image';
    return null;
  }

  if (value.length > 2048) return 'Image URL is too long';
  try {
    const url = new URL(value, 'http://localhost');
    if (url.origin === 'http://localhost' && url.pathname.startsWith('/api/products/')) return null;
    if (url.protocol === 'https:' && !url.username && !url.password) return null;
  } catch {
    // fall through
  }
  return 'Image must be an https URL or an uploaded PNG, JPEG, WebP or GIF';
};

const validateModelSource = (value) => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return '3D model must be a .glb file or URL';

  const dataUri = /^data:(model\/gltf-binary|application\/octet-stream|application\/gltf-binary);base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (dataUri) {
    if (value.length > MAX_IMAGE_SOURCE_SIZE) return '3D .glb file exceeds 9 MB upload limit';
    const head = Buffer.from(dataUri[2].slice(0, 16), 'base64');
    // glTF binary magic header = "glTF" (0x67 0x6C 0x54 0x46)
    if (head.length < 4 || head[0] !== 0x67 || head[1] !== 0x6c || head[2] !== 0x54 || head[3] !== 0x46) {
      return 'Uploaded 3D file is not a valid binary .glb model';
    }
    return null;
  }

  if (value.length > 2048) return '3D model URL is too long';
  if (/^\/models\/[a-zA-Z0-9._-]+\.glb$/.test(value)) return null;
  try {
    const url = new URL(value, 'http://localhost');
    if (url.origin === 'http://localhost' && /^\/api\/products\/[0-9a-fA-F]{24}\/model$/.test(url.pathname)) return null;
    if (url.protocol === 'https:' && !url.username && !url.password) return null;
  } catch {
    // fall through
  }
  return '3D model must be a valid .glb file or https URL';
};

const isProductModelReference = (value, productId) => {
  if (typeof value !== 'string' || !productId) return false;
  try {
    const url = new URL(value, 'http://localhost');
    return url.pathname === `/api/products/${productId}/model`;
  } catch {
    return false;
  }
};

const findInvalidProductImage = (image, contents, productId, variants, availableColors) => {
  if (!(productId && isProductImageReference(image, productId))) {
    const error = validateImageSource(image);
    if (error) return error;
  }
  if (Array.isArray(contents)) {
    for (const content of contents) {
      if (!content || typeof content !== 'object') continue;
      if (productId && content._id && isProductImageReference(content.image, productId, content._id)) continue;
      const error = validateImageSource(content.image);
      if (error) return error;
    }
  }
  if (Array.isArray(variants)) {
    for (const variant of variants) {
      if (!variant || typeof variant !== 'object') continue;
      if (productId && variant._id && isProductImageReference(variant.image, productId, variant._id, 'variant')) continue;
      const error = validateImageSource(variant.image);
      if (error) return `Variant "${variant.name || ''}": ${error}`;
    }
  }
  if (Array.isArray(availableColors)) {
    for (const color of availableColors) {
      if (!color || typeof color !== 'object' || !color.image) continue;
      const error = validateImageSource(color.image);
      if (error) return `Colour "${color.name || ''}": ${error}`;
    }
  }
  return null;
};

/**
 * Validates an "extra photos" list. Entries that point at an already stored
 * photo of this product (…/gallery/<n>) keep the stored data, so admins can
 * remove or reorder photos without re-uploading them. Returns { images } or { error }.
 */
const buildGallery = (input, stored, referencePath, label) => {
  if (input === undefined || input === null) return { images: Array.isArray(stored) ? stored : [] };
  if (!Array.isArray(input)) return { error: `${label}: photos must be a list` };
  const list = input.filter((value) => value !== '' && value !== null && value !== undefined);
  if (list.length > MAX_GALLERY_IMAGES) return { error: `${label}: at most ${MAX_GALLERY_IMAGES} extra photos` };

  const images = [];
  for (const value of list) {
    if (typeof value !== 'string') return { error: `${label}: invalid photo` };
    let pathname = '';
    try { pathname = new URL(value, 'http://localhost').pathname; } catch { /* not a URL */ }
    const match = referencePath && pathname.startsWith(`${referencePath}/gallery/`)
      ? /\/gallery\/(\d+)$/.exec(pathname)
      : null;
    if (match) {
      const previous = (stored || [])[Number(match[1])];
      if (previous) images.push(previous);
      continue;
    }
    const error = validateImageSource(value);
    if (error) return { error: `${label}: ${error}` };
    images.push(value);
  }
  return { images };
};

const imageBytes = (value) => (typeof value === 'string' ? value.length : 0);
const totalImageBytes = (product) =>
  imageBytes(product.image) +
  imageBytes(product.model3d) +
  (product.galleryImages || []).reduce((sum, value) => sum + imageBytes(value), 0) +
  (product.contents || []).reduce((sum, item) => sum + imageBytes(item?.image), 0) +
  (product.availableColors || []).reduce((sum, color) => sum + imageBytes(color?.image), 0) +
  (product.variants || []).reduce((sum, variant) =>
    sum + imageBytes(variant.image) + (variant.gallery || []).reduce((acc, value) => acc + imageBytes(value), 0), 0);
const TOO_MANY_IMAGE_BYTES = 'Too many large photos for one product. Use fewer or smaller photos (each upload is compressed automatically).';

/**
 * Validates the variants sent by the admin form and merges them with the
 * product's existing variants. Existing variant ids are kept so carts and
 * orders that point at them stay valid. Returns { variants } or { error }.
 */
const buildVariants = (input, existingProduct) => {
  if (!Array.isArray(input) || input.length === 0) {
    return { error: 'Add at least one variant (for example: Black, Silver, Gold).' };
  }
  if (input.length > MAX_VARIANTS) {
    return { error: `A product can have at most ${MAX_VARIANTS} variants` };
  }

  const existing = existingProduct?.variants || [];
  const seenNames = new Set();
  const variants = [];

  for (let index = 0; index < input.length; index += 1) {
    const raw = input[index];
    if (!raw || typeof raw !== 'object') return { error: `Variant #${index + 1} is invalid` };

    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!name || name.length > 60) return { error: `Variant #${index + 1} needs a name of up to 60 characters` };
    const nameKey = name.toLowerCase();
    if (seenNames.has(nameKey)) return { error: `Variant name "${name}" is used twice` };
    seenNames.add(nameKey);

    const stock = Number(raw.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > MAX_VARIANT_STOCK) {
      return { error: `Stock for "${name}" must be a whole number of 0 or more` };
    }

    let price = null;
    if (raw.price !== undefined && raw.price !== null && raw.price !== '') {
      price = Number(raw.price);
      if (!Number.isFinite(price) || price <= 0) return { error: `Price for "${name}" must be a positive number, or left empty` };
    }

    const sku = typeof raw.sku === 'string' ? raw.sku.trim() : '';
    if (sku.length > 64) return { error: `SKU for "${name}" is too long` };

    const previous = raw._id && /^[0-9a-fA-F]{24}$/.test(String(raw._id))
      ? existing.find((variant) => String(variant._id) === String(raw._id))
      : null;

    let image = typeof raw.image === 'string' ? raw.image : '';
    if (previous && existingProduct && isProductImageReference(image, existingProduct._id, previous._id, 'variant')) {
      image = previous.image; // unchanged image: keep the stored data
    }

    const galleryResult = buildGallery(
      raw.gallery, // missing = keep this variant's current photos
      previous?.gallery || [],
      previous && existingProduct ? `/api/products/${existingProduct._id}/image/variant/${previous._id}` : null,
      `Variant "${name}"`
    );
    if (galleryResult.error) return { error: galleryResult.error };

    variants.push({
      ...(previous ? { _id: previous._id } : {}),
      name,
      image,
      gallery: galleryResult.images,
      price,
      stock,
      sku,
      isDefault: Boolean(raw.isDefault),
      sortOrder: index,
      active: true
    });
  }

  // Exactly one default: the first one marked, otherwise the first variant.
  const firstDefault = variants.findIndex((variant) => variant.isDefault);
  variants.forEach((variant, index) => { variant.isDefault = index === (firstDefault === -1 ? 0 : firstDefault); });

  return { variants };
};

const isProductImageReference = (value, productId, contentId, kind = 'content') => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value, 'http://localhost');
    const path = `/api/products/${productId}/image${contentId ? `/${kind}/${contentId}` : ''}`;
    return url.pathname === path;
  } catch {
    return false;
  }
};

const getImageExpression = (contentId, kind = 'content', galleryIndex = null, colorIndex = null) => {
  if (colorIndex !== null) {
    return {
      $let: {
        vars: {
          colorImg: { $ifNull: [{ $arrayElemAt: [{ $ifNull: ['$availableColors.image', []] }, colorIndex] }, ''] }
        },
        in: {
          $cond: [
            { $gt: [{ $strLenBytes: '$$colorImg' }, 0] },
            '$$colorImg',
            { $ifNull: ['$image', ''] }
          ]
        }
      }
    };
  }
  if (galleryIndex !== null && !contentId) {
    return { $arrayElemAt: [{ $ifNull: ['$galleryImages', []] }, galleryIndex] };
  }
  if (galleryIndex !== null && kind === 'variant') {
    return {
      $let: {
        vars: {
          variant: {
            $arrayElemAt: [
              {
                $filter: {
                  input: { $ifNull: ['$variants', []] },
                  as: 'item',
                  cond: { $eq: ['$$item._id', new mongoose.Types.ObjectId(contentId)] }
                }
              },
              0
            ]
          }
        },
        in: { $arrayElemAt: [{ $ifNull: ['$$variant.gallery', []] }, galleryIndex] }
      }
    };
  }
  if (!contentId) return '$image';

  if (kind === 'variant') {
    // A variant without its own image shows the main product image.
    return {
      $let: {
        vars: {
          variant: {
            $arrayElemAt: [
              {
                $filter: {
                  input: { $ifNull: ['$variants', []] },
                  as: 'item',
                  cond: { $eq: ['$$item._id', new mongoose.Types.ObjectId(contentId)] }
                }
              },
              0
            ]
          }
        },
        in: {
          $cond: [
            { $gt: [{ $strLenBytes: { $ifNull: ['$$variant.image', ''] } }, 0] },
            '$$variant.image',
            { $ifNull: ['$image', ''] }
          ]
        }
      }
    };
  }

  return {
    $let: {
      vars: {
        content: {
          $arrayElemAt: [
            {
              $filter: {
                input: { $ifNull: ['$contents', []] },
                as: 'item',
                cond: { $eq: ['$$item._id', new mongoose.Types.ObjectId(contentId)] }
              }
            },
            0
          ]
        }
      },
      in: { $ifNull: ['$$content.image', ''] }
    }
  };
};

const readImageChunk = async (productId, imageExpression, offset, length) => {
  const result = await Product.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(productId) } },
    {
      $project: {
        chunk: {
          $substrBytes: [
            { $ifNull: [imageExpression, ''] },
            offset,
            length
          ]
        }
      }
    }
  ]).option({ maxTimeMS: PRODUCT_QUERY_MAX_TIME_MS });

  return result[0]?.chunk || '';
};

const getProductImage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const itemId = req.params.itemId || req.params.variantId;
    const imageKind = req.params.variantId ? 'variant' : 'content';
    const galleryIndex = req.params.galleryIndex === undefined ? null : Number(req.params.galleryIndex);
    const colorIndex = req.params.colorIndex === undefined ? null : Number(req.params.colorIndex);
    if (!/^[0-9a-fA-F]{24}$/.test(id) || (itemId && !/^[0-9a-fA-F]{24}$/.test(itemId)) ||
        (galleryIndex !== null && (!Number.isInteger(galleryIndex) || galleryIndex < 0 || galleryIndex >= MAX_GALLERY_IMAGES)) ||
        (colorIndex !== null && (!Number.isInteger(colorIndex) || colorIndex < 0 || colorIndex >= MAX_CLOTH_OPTIONS))) {
      return res.status(404).json({ message: 'Product image not found' });
    }
    const width = req.query.width === undefined
      ? DEFAULT_PRODUCT_IMAGE_WIDTH
      : Number(req.query.width);
    if (!Number.isSafeInteger(width) || !PRODUCT_IMAGE_WIDTHS.has(width)) {
      return res.status(400).json({ message: 'Image width must be 320, 640, or 960' });
    }

    const imageExpression = getImageExpression(itemId, imageKind, galleryIndex, colorIndex);
    const fallbackExpression = { $ifNull: [imageExpression, ''] };
    const [metadata] = await Product.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id) } },
      {
        $project: {
          status: 1,
          sourceLength: { $strLenBytes: fallbackExpression },
          prefix: { $substrBytes: [fallbackExpression, 0, 64] }
        }
      }
    ]).option({ maxTimeMS: PRODUCT_QUERY_MAX_TIME_MS });

    if (!metadata || !metadata.sourceLength) {
      return res.status(404).json({ message: 'Product image not found' });
    }
    if (metadata.sourceLength > MAX_IMAGE_SOURCE_SIZE) {
      return res.status(413).json({ message: 'Product image exceeds the supported size' });
    }
    res.set({
      'Cache-Control': metadata.status === 'ACTIVE' ? 'public, max-age=300' : 'private, no-store',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Content-Type-Options': 'nosniff',
      // Even if an image were opened directly, nothing in it may run.
      'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox"
    });
    res.vary('Accept');

    const dataUriMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,/.exec(metadata.prefix);
    if (!dataUriMatch) {
      if (metadata.sourceLength > 2048) {
        return res.status(415).json({ message: 'Unsupported product image format' });
      }
      const source = await readImageChunk(id, imageExpression, 0, metadata.sourceLength);
      let target;
      try {
        target = new URL(source);
      } catch {
        return res.status(415).json({ message: 'Unsupported product image format' });
      }
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
        return res.status(415).json({ message: 'Unsupported product image URL' });
      }
      return res.redirect(302, target.toString());
    }

    const encodedChunks = [];
    for (let offset = 0; offset < metadata.sourceLength; offset += IMAGE_CHUNK_SIZE * 4) {
      const offsets = [];
      for (let batchOffset = offset; batchOffset < metadata.sourceLength && batchOffset < offset + IMAGE_CHUNK_SIZE * 4; batchOffset += IMAGE_CHUNK_SIZE) {
        offsets.push(batchOffset);
      }
      const chunks = await Promise.all(offsets.map((chunkOffset) => readImageChunk(
        id,
        imageExpression,
        chunkOffset,
        Math.min(IMAGE_CHUNK_SIZE, metadata.sourceLength - chunkOffset)
      )));
      encodedChunks.push(...chunks);
    }

    const encodedImage = encodedChunks.join('').slice(dataUriMatch[0].length);
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encodedImage)) {
      return res.status(422).json({ message: 'Product image data is invalid' });
    }

    const imageBuffer = Buffer.from(encodedImage, 'base64');
    if (!imageBuffer.length) {
      return res.status(422).json({ message: 'Product image data is empty' });
    }

    const mimeType = dataUriMatch[1].toLowerCase();
    const acceptsWebp = (req.get('accept') || '').includes('image/webp');
    if (acceptsWebp && mimeType !== 'image/gif' && mimeType !== 'image/svg+xml') {
      try {
        const webpImage = await sharp(imageBuffer, { limitInputPixels: 40000000 })
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toBuffer();
        return res.type('image/webp').send(webpImage);
      } catch (error) {
        error.status = 422;
        error.message = 'Product image could not be optimized';
        return next(error);
      }
    }

    return res.type(mimeType).send(imageBuffer);
  } catch (error) {
    next(error);
  }
};

// @desc Stream product 3D .glb model
// @route GET /api/products/:id/model
const getProductModel = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(404).json({ message: '3D model not found' });
    }

    const fallbackExpression = { $ifNull: ['$model3d', ''] };
    const [metadata] = await Product.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id) } },
      {
        $project: {
          status: 1,
          sourceLength: { $strLenBytes: fallbackExpression },
          prefix: { $substrBytes: [fallbackExpression, 0, 96] }
        }
      }
    ]).option({ maxTimeMS: PRODUCT_QUERY_MAX_TIME_MS });

    if (!metadata || !metadata.sourceLength) {
      return res.status(404).json({ message: '3D model not found' });
    }
    if (metadata.sourceLength > MAX_IMAGE_SOURCE_SIZE) {
      return res.status(413).json({ message: '3D model exceeds the supported size' });
    }

    res.set({
      'Cache-Control': metadata.status === 'ACTIVE' ? 'public, max-age=300' : 'private, no-store',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Content-Type-Options': 'nosniff'
    });

    const dataUriMatch = /^data:(model\/gltf-binary|application\/octet-stream|application\/gltf-binary);base64,/.exec(metadata.prefix);
    if (!dataUriMatch) {
      const source = await readImageChunk(id, '$model3d', 0, metadata.sourceLength);
      if (/^\/models\/([a-zA-Z0-9._-]+\.glb)$/.test(source)) {
        const filename = path.basename(source);
        const filePath = path.join(PUBLIC_MODELS_DIR, filename);
        if (filePath.startsWith(PUBLIC_MODELS_DIR) && fs.existsSync(filePath)) {
          res.type('model/gltf-binary');
          return res.sendFile(filePath);
        }
        return res.status(404).json({ message: 'Built-in 3D model file not found' });
      }
      let target;
      try {
        target = new URL(source);
      } catch {
        return res.status(415).json({ message: 'Unsupported 3D model URL' });
      }
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
        return res.status(415).json({ message: 'Unsupported 3D model URL' });
      }
      return res.redirect(302, target.toString());
    }

    const encodedChunks = [];
    for (let offset = 0; offset < metadata.sourceLength; offset += IMAGE_CHUNK_SIZE * 4) {
      const offsets = [];
      for (let batchOffset = offset; batchOffset < metadata.sourceLength && batchOffset < offset + IMAGE_CHUNK_SIZE * 4; batchOffset += IMAGE_CHUNK_SIZE) {
        offsets.push(batchOffset);
      }
      const chunks = await Promise.all(offsets.map((chunkOffset) => readImageChunk(
        id,
        '$model3d',
        chunkOffset,
        Math.min(IMAGE_CHUNK_SIZE, metadata.sourceLength - chunkOffset)
      )));
      encodedChunks.push(...chunks);
    }

    const encodedModel = encodedChunks.join('').slice(dataUriMatch[0].length);
    const glbBuffer = Buffer.from(encodedModel, 'base64');
    if (glbBuffer.length < 12) {
      return res.status(422).json({ message: '3D model data is invalid' });
    }
    res.type('model/gltf-binary');
    return res.send(glbBuffer);
  } catch (error) {
    next(error);
  }
};

// @desc Get all products (Filter ACTIVE for customer, All for admin)
// @route GET /api/products
const getProducts = async (req, res, next) => {
  try {
    const { status, category, excludeCategory, search, includeInactive } = req.query;
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const requestedLimit = req.query.limit === undefined ? 12 : Number(req.query.limit);

    if (hasPagination && (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1)) {
      return res.status(400).json({ message: 'Page and limit must be positive integers' });
    }
    const limit = Math.min(requestedLimit, MAX_PRODUCT_PAGE_SIZE);
    res.set('Cache-Control', 'no-store');

    let filter = {};

    if (includeInactive !== 'true' && req.user?.role !== 'admin') {
      filter.status = 'ACTIVE';
    } else if (status) {
      filter.status = status;
    }

    if (typeof category === 'string' && category.trim()) {
      filter.categoryName = category.trim();
    } else if (typeof excludeCategory === 'string' && excludeCategory.trim()) {
      filter.categoryName = { $ne: excludeCategory.trim() };
    }

    if (typeof search === 'string' && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim().slice(0, 100)), 'i');
      filter.$or = [
        { name: searchRegex },
        { tag: searchRegex },
        { description: searchRegex },
        { tagline: searchRegex }
      ];
    }

    let query = Product.find(filter)
      .select(PRODUCT_RESPONSE_FIELDS)
      .maxTimeMS(PRODUCT_QUERY_MAX_TIME_MS)
      .sort({ createdAt: -1, _id: -1 });

    if (hasPagination) {
      query = query.skip((page - 1) * limit).limit(limit + 1);
    }

    let products = await query.lean();
    products = products.map((product) => serializeProduct(product, req));

    if (hasPagination) {
      const hasNext = products.length > limit;
      products = products.slice(0, limit);
      return res.json({ products, page, limit, hasNext });
    }

    res.json(products);
  } catch (error) {
    next(error);
  }
};

// @desc Get product by ID or Slug
// @route GET /api/products/:id
const getProductById = async (req, res, next) => {
  try {
    const param = req.params.id;
    res.set('Cache-Control', 'no-store');
    let product;

    if (param.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(param)
        .select(PRODUCT_RESPONSE_FIELDS)
        .maxTimeMS(PRODUCT_QUERY_MAX_TIME_MS)
        .lean();
    } else {
      product = await Product.findOne({ slug: param })
        .select(PRODUCT_RESPONSE_FIELDS)
        .maxTimeMS(PRODUCT_QUERY_MAX_TIME_MS)
        .lean();
    }

    if (product) {
      if (product.productType === 'VARIANT') {
        // Return stock held by abandoned checkouts (throttled; does not delay this response).
        require('./paymentController').settleStaleReservations().catch(() => {});
      }
      res.json(serializeProduct(product, req));
    } else {
      res.status(404).json({ message: 'Product box tier not found' });
    }
  } catch (error) {
    next(error);
  }
};

// @desc Admin Create New Product
// @route POST /api/products
const createProduct = async (req, res) => {
  try {
    const {
      name,
      slug,
      price,
      originalPrice,
      tag,
      tagline,
      description,
      fullDescription,
      contents,
      highlights,
      features,
      image,
      galleryImages,
      model3d,
      categoryName,
      status = 'ACTIVE',
      isFeatured = true,
      stock = 100,
      sku,
      weight,
      deliveryCharge = 0
    } = req.body;
    const productType = req.body.productType === 'VARIANT' ? 'VARIANT' : 'SINGLE';

    if (typeof name !== 'string' || !name.trim() || name.length > 200) {
      return res.status(400).json({ message: 'Product name is required' });
    }
    if (!Number.isFinite(Number(price)) || Number(price) <= 0) {
      return res.status(400).json({ message: 'Product price must be a positive number' });
    }
    const normalizedColors = normalizeAvailableColors(req.body.availableColors, null);
    const imageError = findInvalidProductImage(image, contents, undefined, productType === 'VARIANT' ? req.body.variants : undefined, normalizedColors);
    if (imageError) {
      return res.status(400).json({ message: imageError });
    }
    const modelError = validateModelSource(model3d);
    if (modelError) {
      return res.status(400).json({ message: modelError });
    }

    let variants = [];
    if (productType === 'VARIANT') {
      const built = buildVariants(req.body.variants, null);
      if (built.error) return res.status(400).json({ message: built.error });
      variants = built.variants;
    }

    const galleryResult = buildGallery(galleryImages || [], [], null, 'Product photos');
    if (galleryResult.error) return res.status(400).json({ message: galleryResult.error });
    if (totalImageBytes({ image, model3d: model3d || '', contents, galleryImages: galleryResult.images, variants, availableColors: normalizedColors }) > MAX_TOTAL_IMAGE_BYTES) {
      return res.status(413).json({ message: TOO_MANY_IMAGE_BYTES });
    }

    const generatedSlug = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const computedClothStock = computeTotalClothStock(normalizedColors);

    const product = new Product({
      name,
      slug: generatedSlug,
      price: Number(price),
      originalPrice: Number(originalPrice || price),
      tag: tag || '',
      tagline: tagline || '',
      description,
      fullDescription: fullDescription || description,
      contents: Array.isArray(contents) ? contents : [],
      highlights: Array.isArray(highlights) ? highlights : [],
      features: Array.isArray(features) ? features : [],
      image,
      galleryImages: galleryResult.images,
      model3d: model3d || '',
      categoryName: categoryName || 'Mystery Box',
      status,
      isFeatured,
      stock: productType === 'VARIANT'
        ? variants.reduce((sum, variant) => sum + variant.stock, 0)
        : (computedClothStock !== null ? computedClothStock : Number(stock)),
      sku: sku || `SKU-${Date.now()}`,
      weight: weight || '500g',
      deliveryCharge: Number(deliveryCharge),
      productType,
      variants,
      availableSizes: normalizeAvailableSizes(req.body.availableSizes),
      sizePrices: normalizeSizePrices(req.body.sizePrices),
      availableColors: normalizedColors
    });

    const createdProduct = await product.save();
    res.status(201).json(serializeProduct(createdProduct, req));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Admin Update Product
// @route PUT /api/products/:id
const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      const isVariantProduct = req.body.productType === 'VARIANT' || (req.body.productType === undefined && product.productType === 'VARIANT');
      const normalizedColors = req.body.availableColors !== undefined
        ? normalizeAvailableColors(req.body.availableColors, product)
        : undefined;
      const imageError = findInvalidProductImage(
        req.body.image,
        req.body.contents,
        product._id,
        isVariantProduct && Array.isArray(req.body.variants) ? req.body.variants : undefined,
        normalizedColors
      );
      if (imageError) {
        return res.status(400).json({ message: imageError });
      }
      if (req.body.model3d !== undefined && !isProductModelReference(req.body.model3d, product._id)) {
        const modelError = validateModelSource(req.body.model3d);
        if (modelError) return res.status(400).json({ message: modelError });
        product.model3d = req.body.model3d || '';
      }

      // Variants change only when the variant form sends them; the classic form leaves them alone.
      if (isVariantProduct && Array.isArray(req.body.variants)) {
        const built = buildVariants(req.body.variants, product);
        if (built.error) return res.status(400).json({ message: built.error });
        product.productType = 'VARIANT';
        product.variants = built.variants;
        product.stock = built.variants.reduce((sum, variant) => sum + variant.stock, 0);
      } else if (req.body.productType === 'VARIANT' && product.productType !== 'VARIANT') {
        return res.status(400).json({ message: 'Add at least one variant (for example: Black, Silver, Gold).' });
      } else if (req.body.productType === 'SINGLE') {
        product.productType = 'SINGLE';
        product.variants = [];
      }
      if (req.body.price !== undefined && (!Number.isFinite(Number(req.body.price)) || Number(req.body.price) <= 0)) {
        return res.status(400).json({ message: 'Product price must be a positive number' });
      }

      product.name = req.body.name || product.name;
      product.price = req.body.price ?? product.price;
      product.originalPrice = req.body.originalPrice ?? product.originalPrice;
      product.tag = req.body.tag ?? product.tag;
      product.tagline = req.body.tagline ?? product.tagline;
      product.description = req.body.description || product.description;
      product.fullDescription = req.body.fullDescription || product.fullDescription;
      product.highlights = req.body.highlights || product.highlights;
      product.features = req.body.features || product.features;
      if (req.body.image && !isProductImageReference(req.body.image, product._id)) {
        product.image = req.body.image;
      }
      if (req.body.galleryImages !== undefined) {
        const galleryResult = buildGallery(
          req.body.galleryImages,
          product.galleryImages,
          `/api/products/${product._id}/image`,
          'Product photos'
        );
        if (galleryResult.error) return res.status(400).json({ message: galleryResult.error });
        product.galleryImages = galleryResult.images;
      }
      if (Array.isArray(req.body.contents)) {
        const existingContents = product.contents;
        product.contents = req.body.contents.map((content) => {
          const existingContent = content._id ? existingContents.id(content._id) : null;
          const image = existingContent && isProductImageReference(content.image, product._id, content._id)
            ? existingContent.image
            : content.image;
          return { ...content, image };
        });
      } else if (req.body.contents) {
        product.contents = req.body.contents;
      }
      product.categoryName = req.body.categoryName || product.categoryName;
      product.status = req.body.status || product.status;
      product.isFeatured = req.body.isFeatured ?? product.isFeatured;
      if (req.body.availableSizes !== undefined) {
        product.availableSizes = normalizeAvailableSizes(req.body.availableSizes);
      }
      if (req.body.sizePrices !== undefined) {
        product.sizePrices = normalizeSizePrices(req.body.sizePrices);
      }
      if (normalizedColors !== undefined) {
        product.availableColors = normalizedColors;
      }
      if (product.productType !== 'VARIANT') {
        const computedClothStock = computeTotalClothStock(product.availableColors);
        if (computedClothStock !== null) {
          product.stock = computedClothStock;
        } else {
          product.stock = req.body.stock ?? product.stock;
        }
      }
      product.sku = req.body.sku || product.sku;
      product.weight = req.body.weight || product.weight;
      product.deliveryCharge = req.body.deliveryCharge ?? product.deliveryCharge;

      if (totalImageBytes(product) > MAX_TOTAL_IMAGE_BYTES) {
        return res.status(413).json({ message: TOO_MANY_IMAGE_BYTES });
      }

      const updatedProduct = await product.save();
      res.json(serializeProduct(updatedProduct, req));
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Admin Duplicate Product Tier
// @route POST /api/products/:id/duplicate
const duplicateProduct = async (req, res) => {
  try {
    const sourceProduct = await Product.findById(req.params.id);
    if (!sourceProduct) {
      return res.status(404).json({ message: 'Source product tier not found' });
    }

    const newName = `${sourceProduct.name} (Copy)`;
    const newSlug = `${sourceProduct.slug}-copy-${Date.now()}`;

    const clonedProduct = new Product({
      name: newName,
      slug: newSlug,
      price: sourceProduct.price,
      originalPrice: sourceProduct.originalPrice,
      tag: sourceProduct.tag,
      tagline: sourceProduct.tagline,
      description: sourceProduct.description,
      fullDescription: sourceProduct.fullDescription,
      contents: sourceProduct.contents,
      highlights: sourceProduct.highlights,
      features: sourceProduct.features,
      image: sourceProduct.image,
      galleryImages: sourceProduct.galleryImages,
      model3d: sourceProduct.model3d || '',
      categoryName: sourceProduct.categoryName,
      status: 'DRAFT',
      isFeatured: false,
      stock: sourceProduct.stock,
      sku: `SKU-COPY-${Date.now()}`,
      weight: sourceProduct.weight,
      deliveryCharge: sourceProduct.deliveryCharge,
      productType: sourceProduct.productType || 'SINGLE',
      availableSizes: Array.isArray(sourceProduct.availableSizes) ? sourceProduct.availableSizes : [],
      sizePrices: Array.isArray(sourceProduct.sizePrices) ? sourceProduct.sizePrices : [],
      availableColors: Array.isArray(sourceProduct.availableColors) ? sourceProduct.availableColors : [],
      // New ids for the copy's variants so the two products never share stock.
      variants: (sourceProduct.variants || []).map((variant) => {
        const { _id, ...rest } = variant.toObject();
        return { ...rest, sku: rest.sku ? `${rest.sku}-COPY` : '' };
      })
    });

    const savedClone = await clonedProduct.save();
    res.status(201).json(serializeProduct(savedClone, req));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc Admin Delete Product
// @route DELETE /api/products/:id
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (product) {
      await product.deleteOne();
      res.json({ message: 'Product box tier removed' });
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getProducts,
  getProductById,
  getProductImage,
  getProductModel,
  createProduct,
  updateProduct,
  duplicateProduct,
  deleteProduct
};
