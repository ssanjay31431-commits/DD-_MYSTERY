/*
 * Product variants: admin creation, listing, cart, checkout and variant stock.
 *
 * Same isolation as security.test.js: in-memory MongoDB, the project's .env is
 * never loaded, and all outbound HTTP (Cashfree, email, SMS) is stubbed.
 */
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

require('dotenv').config = () => ({ parsed: {} });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.CASHFREE_CLIENT_ID = 'TEST_APP_ID';
process.env.CASHFREE_CLIENT_SECRET = crypto.randomBytes(24).toString('hex');
process.env.CASHFREE_ENV = 'SANDBOX';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.DISABLE_RATE_LIMIT = 'true'; // the concurrency test fires many checkouts at once
for (const key of ['BREVO_API_KEY', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'FAST2SMS_API_KEY', 'SMS_API_KEY', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'CRON_SECRET']) {
  process.env[key] = '';
}
process.env.SMS_MOCK = 'true';

// ---- Cashfree stub ---------------------------------------------------------
const axios = require('axios');
const cashfreeOrders = new Map(); // order_id -> { order_status, order_amount, order_expiry_time }
let failNextCashfreeCreate = false;
axios.post = async (url, payload) => {
  if (String(url).includes('cashfree.com/pg/orders')) {
    if (failNextCashfreeCreate) {
      failNextCashfreeCreate = false;
      const error = new Error('Cashfree unavailable');
      error.response = { status: 502, data: { message: 'Cashfree unavailable' } };
      throw error;
    }
    cashfreeOrders.set(payload.order_id, {
      order_status: 'ACTIVE',
      order_amount: payload.order_amount,
      order_expiry_time: payload.order_expiry_time
    });
    return { data: { order_id: payload.order_id, payment_session_id: `session_${payload.order_id}`, order_amount: payload.order_amount } };
  }
  throw new Error(`Blocked outbound POST in tests: ${new URL(url).host}`);
};
axios.get = async (url) => {
  const match = /cashfree\.com\/pg\/orders\/([^/?]+)/.exec(String(url));
  if (match) {
    const id = decodeURIComponent(match[1]);
    return { data: { order_id: id, cf_order_id: `cf_${id}`, ...(cashfreeOrders.get(id) || { order_status: 'ACTIVE', order_amount: 0 }) } };
  }
  throw new Error(`Blocked outbound GET in tests: ${new URL(url).host}`);
};

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

let mongo;
let app;
let Product;
let Payment;
let Order;
let User;
let adminToken;
let customerToken;
let watch; // the variant product as returned by the API

const variantByName = (product, name) => product.variants.find((variant) => variant.name === name);
const stockOf = async (name) => {
  const doc = await Product.findById(watch._id).lean();
  return doc.variants.find((variant) => variant.name === name).stock;
};
const allStock = async () => {
  const doc = await Product.findById(watch._id).lean();
  return Object.fromEntries(doc.variants.map((variant) => [variant.name, variant.stock]));
};

const login = async (email, password) => (await request(app).post('/api/auth/login').send({ email, password })).body.token;
const auth = (token) => ({ Authorization: `Bearer ${token}` });

const checkout = (items) => request(app).post('/api/payments/create-order').set(auth(customerToken)).send({
  items,
  deliveryAddress: { fullName: 'Watch Buyer', mobileNumber: '9876543210', city: 'Chennai', pincode: '600001' }
});
const variantItem = (name, quantity = 1) => ({
  product: String(watch._id), variantId: String(variantByName(watch, name)._id), quantity, unitPrice: 1
});

const sendSignedWebhook = (orderId) => {
  const raw = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: orderId }, payment: { payment_status: 'SUCCESS', cf_payment_id: `cfp_${orderId}` } } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac('sha256', process.env.CASHFREE_CLIENT_SECRET).update(timestamp + raw).digest('base64');
  return request(app).post('/api/payments/webhook')
    .set('Content-Type', 'application/json').set('x-webhook-signature', signature).set('x-webhook-timestamp', timestamp)
    .send(raw);
};

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongo.getUri('ddvariants');
  app = require('../server');
  Product = require('../models/Product');
  Payment = require('../models/Payment');
  Order = require('../models/Order');
  User = require('../models/User');
  await require('../config/db')();
  await Product.init(); // build unique indexes before parallel writes

  await User.create({ name: 'Admin', email: 'admin@example.com', password: 'admin-pass-123', role: 'admin' });
  await User.create({ name: 'Buyer', email: 'buyer@example.com', password: 'buyer-pass-123', role: 'customer' });
  adminToken = await login('admin@example.com', 'admin-pass-123');
  customerToken = await login('buyer@example.com', 'buyer-pass-123');
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('Admin: creating products', () => {
  test('1. an individual product is created exactly as before', async () => {
    const res = await request(app).post('/api/products').set(auth(adminToken)).send({
      name: 'Classic Box', price: 499, description: 'Single product', image: PNG, stock: 40
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.productType, 'SINGLE');
    assert.deepEqual(res.body.variants, []);
    assert.equal(res.body.stock, 40);
  });

  test('2. one watch with four variants is ONE product with independent stock', async () => {
    const res = await request(app).post('/api/products').set(auth(adminToken)).send({
      name: 'Premium Watch', price: 1999, description: 'A watch in four finishes', image: PNG,
      categoryName: 'Watches', productType: 'VARIANT',
      variants: [
        { name: 'Black', stock: 10, image: PNG, sku: 'PW-BLK' },
        { name: 'Silver', stock: 5, image: PNG },
        { name: 'Gold', stock: 8, price: 2499, image: PNG, isDefault: true },
        { name: 'Rose Gold', stock: 3 } // no own image: falls back to the main image
      ]
    });
    assert.equal(res.status, 201, res.body.message);
    watch = res.body;
    assert.equal(watch.productType, 'VARIANT');
    assert.equal(watch.variants.length, 4);
    assert.equal(watch.stock, 26);
    assert.equal(variantByName(watch, 'Gold').isDefault, true);
    assert.equal(variantByName(watch, 'Gold').effectivePrice, 2499);
    assert.equal(variantByName(watch, 'Black').effectivePrice, 1999);
    assert.match(variantByName(watch, 'Silver').image, /\/image\/variant\/[0-9a-f]{24}$/);
    assert.equal(await Product.countDocuments({ name: 'Premium Watch' }), 1);
  });

  test('invalid variant input is refused', async () => {
    const base = { name: 'Bad Watch', price: 100, description: 'x', image: PNG, productType: 'VARIANT' };
    const cases = [
      { ...base, variants: [] },
      { ...base, variants: [{ name: 'Black', stock: 1 }, { name: 'black', stock: 2 }] },
      { ...base, variants: [{ name: 'Black', stock: -1 }] },
      { ...base, variants: [{ name: 'Black', stock: 1.5 }] },
      { ...base, variants: [{ name: 'Black', stock: 1, price: -5 }] },
      { ...base, variants: [{ name: 'Black', stock: 1, image: `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}` }] }
    ];
    for (const body of cases) {
      const res = await request(app).post('/api/products').set(auth(adminToken)).send(body);
      assert.equal(res.status, 400, JSON.stringify(body.variants));
    }
  });

  test('customers cannot create variant products', async () => {
    const res = await request(app).post('/api/products').set(auth(customerToken)).send({
      name: 'Sneaky', price: 1, description: 'x', image: PNG, productType: 'VARIANT', variants: [{ name: 'A', stock: 99 }]
    });
    assert.equal(res.status, 403);
  });
});

describe('Storefront: listing and details', () => {
  test('3. the listing shows the watch once', async () => {
    const res = await request(app).get('/api/products');
    const watches = res.body.filter((product) => product.name === 'Premium Watch');
    assert.equal(watches.length, 1);
    assert.equal(watches[0].variants.length, 4);
  });

  test('4. every variant has its own image URL that serves an image', async () => {
    const details = (await request(app).get(`/api/products/${watch._id}`)).body;
    for (const variant of details.variants) {
      const path = new URL(variant.image).pathname;
      const img = await request(app).get(path).set('Accept', 'image/png');
      assert.equal(img.status, 200, `${variant.name} image`);
      assert.match(img.headers['content-type'], /^image\//);
    }
  });
});

describe('Cart', () => {
  test('5-7. Black and Gold are stored as separate cart lines with their own price', async () => {
    await request(app).post('/api/cart/add').set(auth(customerToken)).send({ productId: watch._id, variantId: variantByName(watch, 'Black')._id, quantity: 1 });
    const res = await request(app).post('/api/cart/add').set(auth(customerToken)).send({ productId: watch._id, variantId: variantByName(watch, 'Gold')._id, quantity: 1 });
    assert.equal(res.status, 201);
    const lines = res.body.items.filter((item) => String(item.product._id) === String(watch._id));
    assert.deepEqual(lines.map((item) => item.variantName), ['Black', 'Gold']);
    assert.deepEqual(lines.map((item) => item.unitPrice), [1999, 2499]);
    assert.ok(lines.every((item) => /\/image\/variant\//.test(item.variantImage)));
  });

  test('a variant product cannot be added without choosing an option, or beyond stock', async () => {
    const noVariant = await request(app).post('/api/cart/add').set(auth(customerToken)).send({ productId: watch._id, quantity: 1 });
    assert.equal(noVariant.status, 400);
    const tooMany = await request(app).post('/api/cart/add').set(auth(customerToken)).send({ productId: watch._id, variantId: variantByName(watch, 'Rose Gold')._id, quantity: 4 });
    assert.equal(tooMany.status, 400);
  });
});

describe('Checkout and variant stock', () => {
  test('8. buying one Gold watch lowers only Gold, and only once', async () => {
    const before = await allStock();
    const res = await checkout([variantItem('Gold')]);
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.amount, 2499, 'Gold price comes from the database');
    const orderId = res.body.orderId;
    assert.ok(cashfreeOrders.get(orderId).order_expiry_time, 'payment window is limited while stock is held');

    assert.equal(await stockOf('Gold'), before.Gold - 1, 'held during payment');
    cashfreeOrders.get(orderId).order_status = 'PAID';
    for (let i = 0; i < 3; i += 1) assert.equal((await sendSignedWebhook(orderId)).status, 200);

    const after = await allStock();
    assert.deepEqual(after, { ...before, Gold: before.Gold - 1 });
    const order = await Order.findOne({ orderId }).lean();
    assert.equal(order.items[0].variant.name, 'Gold');
    assert.equal(order.items[0].productSnapshot.name, 'Premium Watch (Gold)');
    assert.equal((await Payment.findOne({ orderId })).stockState, 'COMMITTED');
  });

  test('9. a sold-out variant shows as out of stock and cannot be bought', async () => {
    const first = await checkout([variantItem('Rose Gold', 3)]);
    assert.equal(first.status, 201, first.body.message);
    const details = (await request(app).get(`/api/products/${watch._id}`)).body;
    const roseGold = variantByName(details, 'Rose Gold');
    assert.equal(roseGold.stock, 0);
    assert.equal(roseGold.inStock, false);
    const second = await checkout([variantItem('Rose Gold', 1)]);
    assert.ok([400, 409].includes(second.status));
    assert.equal(await stockOf('Rose Gold'), 0);
  });

  test('simultaneous checkouts never oversell (8 buyers, 5 Silver)', async () => {
    assert.equal(await stockOf('Silver'), 5);
    const results = await Promise.all(Array.from({ length: 8 }, () => checkout([variantItem('Silver')])));
    const ok = results.filter((res) => res.status === 201).length;
    const refused = results.filter((res) => [400, 409].includes(res.status)).length;
    assert.equal(ok, 5);
    assert.equal(refused, 3);
    assert.equal(await stockOf('Silver'), 0);
  });

  test('10a. a cancelled / expired payment gives the stock back exactly once', async () => {
    const before = await stockOf('Black');
    const res = await checkout([variantItem('Black', 2)]);
    const orderId = res.body.orderId;
    assert.equal(await stockOf('Black'), before - 2);

    cashfreeOrders.get(orderId).order_status = 'TERMINATED';
    await request(app).get(`/api/payments/status/${orderId}`).set(auth(customerToken));
    await request(app).get(`/api/payments/status/${orderId}`).set(auth(customerToken));
    assert.equal(await stockOf('Black'), before, 'restored once, not twice');
    assert.equal(await Order.countDocuments({ orderId }), 0);
  });

  test('10b. an abandoned checkout is released after its payment window', async () => {
    const before = await stockOf('Black');
    const res = await checkout([variantItem('Black')]);
    const orderId = res.body.orderId;
    await Payment.updateOne({ orderId }, { $set: { reservationExpiresAt: new Date(Date.now() - 60 * 60 * 1000) } });

    const { settleStaleReservations } = require('../controllers/paymentController');
    await settleStaleReservations({ force: true });
    assert.equal(await stockOf('Black'), before);
    assert.equal((await Payment.findOne({ orderId })).stockState, 'RELEASED');
  });

  test('10c. a stale hold that was actually paid becomes an order instead of being released', async () => {
    const before = await stockOf('Black');
    const res = await checkout([variantItem('Black')]);
    const orderId = res.body.orderId;
    cashfreeOrders.get(orderId).order_status = 'PAID';
    await Payment.updateOne({ orderId }, { $set: { reservationExpiresAt: new Date(Date.now() - 60 * 60 * 1000) } });

    const { settleStaleReservations } = require('../controllers/paymentController');
    await settleStaleReservations({ force: true });
    assert.equal(await stockOf('Black'), before - 1);
    assert.equal(await Order.countDocuments({ orderId }), 1);
  });

  test('10d. if Cashfree is down, the held stock is returned immediately', async () => {
    const before = await stockOf('Black');
    failNextCashfreeCreate = true;
    const res = await checkout([variantItem('Black')]);
    assert.ok(res.status >= 500);
    assert.equal(await stockOf('Black'), before);
  });

  test('a variant must be chosen at checkout and its price cannot be faked', async () => {
    const missing = await checkout([{ product: String(watch._id), quantity: 1, unitPrice: 1 }]);
    assert.equal(missing.status, 400);
    const fakeId = await checkout([{ product: String(watch._id), variantId: String(new mongoose.Types.ObjectId()), quantity: 1 }]);
    assert.equal(fakeId.status, 400);
  });
});

describe('Admin edits and backward compatibility', () => {
  test('editing keeps variant ids and images; the classic form leaves variants alone', async () => {
    const current = (await request(app).get(`/api/products/${watch._id}`)).body;
    const ids = current.variants.map((variant) => String(variant._id));
    const edited = current.variants.map((variant) => ({ ...variant, stock: variant.name === 'Rose Gold' ? 7 : variant.stock }));
    const res = await request(app).put(`/api/products/${watch._id}`).set(auth(adminToken))
      .send({ ...current, variants: edited });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual(res.body.variants.map((variant) => String(variant._id)), ids);
    assert.equal(variantByName(res.body, 'Rose Gold').stock, 7);
    const stored = await Product.findById(watch._id).lean();
    assert.ok(stored.variants.find((variant) => variant.name === 'Black').image.startsWith('data:image/png'), 'image kept');

    const classic = await request(app).put(`/api/products/${watch._id}`).set(auth(adminToken)).send({ name: 'Premium Watch', price: 2099 });
    assert.equal(classic.status, 200);
    assert.equal(classic.body.variants.length, 4);
  });

  test('11. existing products without productType still list, check out, and keep their stock', async () => {
    const legacy = await Product.collection.insertOne({
      name: 'Legacy Box', slug: 'legacy-box', price: 299, description: 'old', image: 'https://example.com/a.png', status: 'ACTIVE', stock: 50, createdAt: new Date()
    });
    const details = (await request(app).get(`/api/products/${legacy.insertedId}`)).body;
    assert.equal(details.productType, 'SINGLE');
    const res = await checkout([{ product: String(legacy.insertedId), quantity: 2 }]);
    assert.equal(res.status, 201);
    assert.equal(res.body.amount, 598);
    assert.equal((await Payment.findOne({ orderId: res.body.orderId })).stockState, 'NONE');
    assert.equal((await Product.findById(legacy.insertedId).lean()).stock, 50, 'individual product stock behaves as before');
  });

  test('duplicating a variant product gives the copy its own variants', async () => {
    const res = await request(app).post(`/api/products/${watch._id}/duplicate`).set(auth(adminToken));
    assert.equal(res.status, 201);
    const originalIds = new Set(watch.variants.map((variant) => String(variant._id)));
    assert.ok(res.body.variants.every((variant) => !originalIds.has(String(variant._id))));
  });
});

describe('Extra photos (front, back, side views)', () => {
  // Distinct valid PNG data URLs (same header, different trailing bytes).
  const photo = (tag) => {
    const bytes = Buffer.concat([Buffer.from(PNG.split(',')[1], 'base64'), Buffer.from(`#${tag}`)]);
    return `data:image/png;base64,${bytes.toString('base64')}`;
  };
  let gp;

  test('a product and each variant can carry several photos, served by URL', async () => {
    const res = await request(app).post('/api/products').set(auth(adminToken)).send({
      name: 'Gallery Watch', price: 200, originalPrice: 400, description: 'Watch with views', image: PNG, productType: 'VARIANT',
      galleryImages: [photo('p0'), photo('p1')],
      variants: [
        { name: 'Pink', stock: 4, image: PNG, gallery: [photo('front'), photo('back'), photo('side')] },
        { name: 'Blue', stock: 2 }
      ]
    });
    assert.equal(res.status, 201, res.body.message);
    gp = res.body;
    assert.equal(gp.galleryImages.length, 2);
    const pink = variantByName(gp, 'Pink');
    assert.equal(pink.gallery.length, 3);
    assert.deepEqual(variantByName(gp, 'Blue').gallery, []);

    for (const url of [...gp.galleryImages, ...pink.gallery]) {
      const img = await request(app).get(new URL(url).pathname).set('Accept', 'image/png');
      assert.equal(img.status, 200, url);
    }
    const missing = await request(app).get(`/api/products/${gp._id}/image/variant/${pink._id}/gallery/7`);
    assert.equal(missing.status, 404);
  });

  test('photos can be reordered and removed without re-uploading, and new ones added', async () => {
    const pink = variantByName(gp, 'Pink');
    const stored = await Product.findById(gp._id).lean();
    const original = stored.variants.find((variant) => variant.name === 'Pink').gallery;

    const variants = gp.variants.map((variant) => (variant.name === 'Pink'
      ? { ...variant, gallery: [pink.gallery[2], pink.gallery[0], photo('new')] } // side, front, new; back removed
      : variant));
    const res = await request(app).put(`/api/products/${gp._id}`).set(auth(adminToken)).send({ ...gp, variants });
    assert.equal(res.status, 200, res.body.message);

    const after = (await Product.findById(gp._id).lean()).variants.find((variant) => variant.name === 'Pink').gallery;
    assert.deepEqual(after, [original[2], original[0], photo('new')]);
    assert.equal((await Product.findById(gp._id).lean()).galleryImages.length, 2, 'parent photos untouched');
  });

  test('photos are kept when a save does not mention them', async () => {
    const current = (await request(app).get(`/api/products/${gp._id}`)).body;
    const withoutGallery = current.variants.map(({ gallery, ...rest }) => rest);
    const { galleryImages, ...rest } = current;
    const res = await request(app).put(`/api/products/${gp._id}`).set(auth(adminToken)).send({ ...rest, variants: withoutGallery });
    assert.equal(res.status, 200, res.body.message);
    assert.equal(variantByName(res.body, 'Pink').gallery.length, 3);
    assert.equal(res.body.galleryImages.length, 2);
  });

  test('unsafe or excessive photos are refused', async () => {
    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}`;
    const base = { name: 'Bad Gallery', price: 10, description: 'x', image: PNG };
    const bad = await request(app).post('/api/products').set(auth(adminToken)).send({ ...base, galleryImages: [svg] });
    assert.equal(bad.status, 400);
    const tooMany = await request(app).post('/api/products').set(auth(adminToken)).send({
      ...base, productType: 'VARIANT', variants: [{ name: 'A', stock: 1, gallery: Array.from({ length: 9 }, (_, i) => photo(i)) }]
    });
    assert.equal(tooMany.status, 400);
  });
});

describe('Per-size clothing pricing', () => {
  let pantProduct;

  test('each size stores and updates its own selling price, and cart & checkout charge the exact DB size price', async () => {
    const created = await request(app).post('/api/products').set(auth(adminToken)).send({
      name: 'Cargo Jogger Pant Size Pricing',
      categoryName: 'DD Clothing',
      tag: 'Pant',
      price: 1099,
      originalPrice: 1500,
      description: 'Cargo trouser with per-size price',
      image: PNG,
      productType: 'SINGLE',
      availableSizes: ['28', '38 to 42', '46 to 50'],
      sizePrices: [
        { size: '28', price: 1099, originalPrice: 1500 },
        { size: '38 to 42', price: 1199, originalPrice: 1600 },
        { size: '46 to 50', price: 1299, originalPrice: 1700 }
      ],
      availableColors: [
        {
          name: 'Black',
          hex: '#111111',
          sizeStocks: [
            { size: '28', stock: 5 },
            { size: '38 to 42', stock: 5 },
            { size: '46 to 50', stock: 5 }
          ]
        }
      ]
    });
    assert.equal(created.status, 201, created.body.message);
    pantProduct = created.body;
    assert.equal(pantProduct.sizePrices.length, 3);
    assert.equal(pantProduct.sizePrices[2].price, 1299);

    const cartRes = await request(app).post('/api/cart/add').set(auth(customerToken)).send({
      productId: pantProduct._id,
      quantity: 1,
      customization: {
        recipientName: 'DD Clothing Order',
        birthdayDate: '2026-12-29',
        favoriteColor: 'Black',
        theme: 'Size 46 to 50',
        selectedSize: '46 to 50',
        selectedColor: 'Black'
      }
    });
    assert.equal(cartRes.status, 201, cartRes.body.message);
    const addedLine = cartRes.body.items[cartRes.body.items.length - 1];
    assert.equal(addedLine.unitPrice, 1299);

    const payRes = await checkout([
      {
        product: { _id: pantProduct._id },
        quantity: 1,
        unitPrice: 1,
        customization: { selectedSize: '38 to 42', selectedColor: 'Black' }
      }
    ]);
    assert.equal(payRes.status, 201, payRes.body.message);
    assert.equal(payRes.body.amount, 1199, 'checkout must enforce size price from database');

    const updated = await request(app).put(`/api/products/${pantProduct._id}`).set(auth(adminToken)).send({
      sizePrices: [
        { size: '28', price: 1099 },
        { size: '38 to 42', price: 1349 },
        { size: '46 to 50', price: 1499 }
      ]
    });
    assert.equal(updated.status, 200, updated.body.message);
    assert.equal(updated.body.sizePrices.find((s) => s.size === '46 to 50').price, 1499);

    const payUpdated = await checkout([
      {
        product: { _id: pantProduct._id },
        quantity: 1,
        customization: { selectedSize: '46 to 50', selectedColor: 'Black' }
      }
    ]);
    assert.equal(payUpdated.status, 201, payUpdated.body.message);
    assert.equal(payUpdated.body.amount, 1499);
  });
});
