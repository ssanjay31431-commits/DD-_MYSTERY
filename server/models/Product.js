const mongoose = require('mongoose');

const boxItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  image: { type: String, required: true },
  description: { type: String, default: '' },
  quantity: { type: Number, default: 1 },
  category: { type: String, default: 'Collectibles' },
  isMystery: { type: Boolean, default: false },
  sortOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true }
});

// One purchasable option of a "Multiple Products / Variants" product
// (e.g. the Gold colour of a watch). Each variant keeps its own stock.
const variantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  image: { type: String, default: '' }, // empty = use the parent product image
  gallery: { type: [String], default: [] }, // extra views of this variant (back, side, ...)
  galleryCount: { type: Number, default: 0 }, // kept in sync on save; lets lists skip the image data
  price: { type: Number, min: 0, default: null }, // null = use the parent price
  stock: { type: Number, min: 0, default: 0 },
  sku: { type: String, default: '', trim: true, maxlength: 64 },
  isDefault: { type: Boolean, default: false },
  sortOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true }
});

const sizeStockSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true, maxlength: 32 },
    stock: { type: Number, min: 0, default: 0 }
  },
  { _id: false }
);

const sizePriceSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true, maxlength: 32 },
    price: { type: Number, min: 1, required: true },
    originalPrice: { type: Number, min: 0, default: null }
  },
  { _id: false }
);

const colorOptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    hex: { type: String, default: '#111111', trim: true, maxlength: 20 },
    image: { type: String, default: '' },
    hasImage: { type: Boolean, default: false },
    stock: { type: Number, min: 0, default: null },
    sizeStocks: { type: [sizeStockSchema], default: [] }
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    // SINGLE: the classic product (existing documents have no value and count as SINGLE).
    // VARIANT: one listing with several variants, each with its own stock.
    productType: { type: String, enum: ['SINGLE', 'VARIANT'], default: 'SINGLE' },
    variants: { type: [variantSchema], default: [] },
    availableSizes: { type: [String], default: [] },
    sizePrices: { type: [sizePriceSchema], default: [] },
    availableColors: { type: [colorOptionSchema], default: [] },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    tag: { type: String, default: '' }, // e.g. "90s NOSTALGIA", "CHOCO SURPRISE"
    tagline: { type: String, default: '' },
    description: { type: String, required: true },
    fullDescription: { type: String, default: '' },
    contents: [boxItemSchema], // Rich Box Items with Images
    highlights: [{ type: String }],
    features: [{ type: String }],
    image: { type: String, required: true },
    galleryImages: [{ type: String }], // extra views of the product (back, side, ...)
    galleryCount: { type: Number, default: 0 }, // kept in sync on save
    model3d: { type: String, default: '' }, // optional .glb 3D model (rack or product)
    hasModel3d: { type: Boolean, default: false },
    categoryName: { type: String, default: 'Mystery Box' },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'DRAFT', 'OUT_OF_STOCK'],
      default: 'ACTIVE'
    },
    isFeatured: { type: Boolean, default: true },
    stock: { type: Number, default: 100 },
    sku: { type: String, default: '' },
    weight: { type: String, default: '500g' },
    deliveryCharge: { type: Number, default: 0 },
    advanceAmount: { type: Number, default: 100 },
    rating: { type: Number, default: 4.9 },
    numReviews: { type: Number, default: 24 }
  },
  { timestamps: true }
);

// Photo counts let product lists build gallery URLs without loading the base64 images.
productSchema.pre('validate', function syncGalleryCounts() {
  this.galleryCount = Array.isArray(this.galleryImages) ? this.galleryImages.length : 0;
  this.hasModel3d = Boolean(this.model3d);
  (this.variants || []).forEach((variant) => {
    variant.galleryCount = Array.isArray(variant.gallery) ? variant.gallery.length : 0;
  });
  (this.availableColors || []).forEach((color) => {
    color.hasImage = Boolean(color.image);
  });
});

productSchema.index({ status: 1, isFeatured: -1 });
productSchema.index({ status: 1, createdAt: -1, _id: -1 });
productSchema.index({ status: 1, categoryName: 1, createdAt: -1, _id: -1 });
productSchema.index({ createdAt: -1, _id: -1 });

module.exports = mongoose.model('Product', productSchema);
