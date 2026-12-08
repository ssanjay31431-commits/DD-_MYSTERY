/*
 * Security regression tests.
 *
 * Runs the real Express app against a throwaway in-memory MongoDB.
 * - The project's .env is never loaded (dotenv is stubbed), so no production
 *   database or credentials are touched.
 * - All outbound HTTP (Cashfree, Brevo, SMS) is stubbed; nothing leaves the machine.
 *
 * Run: npm test   (from server/)
 */
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// ---- isolate from real configuration --------------------------------------
require('dotenv').config = () => ({ parsed: {} });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.CASHFREE_CLIENT_ID = 'TEST_APP_ID';
process.env.CASHFREE_CLIENT_SECRET = crypto.randomBytes(24).toString('hex');
process.env.CASHFREE_ENV = 'SANDBOX';
process.env.CLIENT_URL = 'http://localhost:5173';
for (const key of ['BREVO_API_KEY', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'FAST2SMS_API_KEY', 'SMS_API_KEY', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'CRON_SECRET']) {
  process.env[key] = '';
}
process.env.SMS_MOCK = 'true';

// ---- stub outbound HTTP ----------------------------------------------------
const axios = require('axios');
const cashfreeOrders = new Map(); // order_id -> { order_status, order_amount }
axios.post = async (url, payload) => {
  if (String(url).includes('cashfree.com/pg/orders')) {
    cashfreeOrders.set(payload.order_id, { order_status: 'ACTIVE', order_amount: payload.order_amount });
    return { data: { order_id: payload.order_id, payment_session_id: `session_${payload.order_id}`, order_amount: payload.order_amount } };
  }
  throw new Error(`Blocked outbound POST in tests: ${new URL(url).host}`);
};
axios.get = async (url) => {
  const match = /cashfree\.com\/pg\/orders\/([^/?]+)/.exec(String(url));
  if (match) {
    const id = decodeURIComponent(match[1]);
    const order = cashfreeOrders.get(id) || { order_status: 'ACTIVE', order_amount: 0 };
    return { data: { order_id: id, cf_order_id: `cf_${id}`, ...order } };
  }
  throw new Error(`Blocked outbound GET in tests: ${new URL(url).host}`);
};

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');

let mongo;
let app;
let User;
let Product;
let Order;
let Coupon;
let customerA;
let customerB;
let adminUser;
let product;

const signWebhook = (rawBody, timestamp = String(Math.floor(Date.now() / 1000))) => ({
  timestamp,
  signature: crypto
    .createHmac('sha256', process.env.CASHFREE_CLIENT_SECRET)
    .update(timestamp + rawBody)
    .digest('base64')
});

const login = async (email, password) => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200, `login for ${email} should succeed`);
  return res.body.token;
};

const startCheckout = async (token, overrides = {}) => request(app)
  .post('/api/payments/create-order')
  .set('Authorization', `Bearer ${token}`)
  .send({
    items: [{ product: String(product._id), quantity: 1, unitPrice: 1 }],
    deliveryAddress: { fullName: 'Test Customer', mobileNumber: '9876543210', city: 'Chennai', pincode: '600001' },
    ...overrides
  });

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongo.getUri('ddtest');

  app = require('../server');
  User = require('../models/User');
  Product = require('../models/Product');
  Order = require('../models/Order');
  Coupon = require('../models/Coupon');
  await require('../config/db')();

  await User.create({ name: 'Customer A', email: 'a@example.com', password: 'password-a-123', role: 'customer' });
  await User.create({ name: 'Customer B', email: 'b@example.com', password: 'password-b-123', role: 'customer' });
  await User.create({ name: 'Admin', email: 'admin@example.com', password: 'admin-pass-123', role: 'admin' });
  product = await Product.create({ name: 'Test Box', slug: 'test-box', price: 499, originalPrice: 799, description: 'test', image: 'https://example.com/box.png' });

  customerA = await login('a@example.com', 'password-a-123');
  customerB = await login('b@example.com', 'password-b-123');
  adminUser = await login('admin@example.com', 'admin-pass-123');
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('HTTP hardening', () => {
  test('security headers are set and x-powered-by is hidden', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['content-security-policy']?.includes("default-src 'none'"));
    assert.ok(res.headers['strict-transport-security']);
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  test('unknown origins are refused by CORS', async () => {
    const res = await request(app).get('/api/products').set('Origin', 'https://evil.example');
    assert.equal(res.status, 403);
  });

  test('oversized JSON bodies are rejected outside product uploads', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'x@example.com', password: 'x'.repeat(2 * 1024 * 1024) }));
    assert.equal(res.status, 413);
  });
});

describe('Authentication', () => {
  test('NoSQL operator injection in login is rejected', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    assert.equal(res.status, 400);
    assert.equal(res.body.token, undefined);
  });

  test('a forged (unsigned) Google token cannot log in, even as the admin', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ email: 'admin@example.com', sub: '123', email_verified: true })).toString('base64url');
    const res = await request(app).post('/api/auth/google').send({ credential: `${header}.${payload}.` });
    assert.equal(res.status, 401);
    assert.equal(res.body.token, undefined);
  });

  test('repeated failed logins are rate limited', async () => {
    let last;
    for (let i = 0; i < 9; i += 1) {
      last = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: `wrong-${i}` });
    }
    assert.equal(last.status, 429);
  });

  test('short passwords are refused at registration', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Short', email: 'short@example.com', password: '123' });
    assert.equal(res.status, 400);
  });

  test('a password change needs the current password and revokes older tokens', async () => {
    const email = 'changer@example.com';
    await User.create({ name: 'Changer', email, password: 'original-pass-1', role: 'customer' });
    const oldToken = await login(email, 'original-pass-1');

    const denied = await request(app).put('/api/auth/profile').set('Authorization', `Bearer ${oldToken}`)
      .send({ password: 'brand-new-pass-1' });
    assert.equal(denied.status, 401);

    await new Promise((resolve) => setTimeout(resolve, 1100)); // token iat has 1-second resolution
    const changed = await request(app).put('/api/auth/profile').set('Authorization', `Bearer ${oldToken}`)
      .send({ password: 'brand-new-pass-1', currentPassword: 'original-pass-1' });
    assert.equal(changed.status, 200);
    assert.ok(changed.body.token, 'a fresh token is returned');

    const withOld = await request(app).get('/api/auth/profile').set('Authorization', `Bearer ${oldToken}`);
    assert.equal(withOld.status, 401);
    const withNew = await request(app).get('/api/auth/profile').set('Authorization', `Bearer ${changed.body.token}`);
    assert.equal(withNew.status, 200);
    assert.equal(withNew.body.password, undefined);
  });
});

describe('Access control', () => {
  test('customers cannot call admin APIs', async () => {
    for (const path of ['/api/admin/dashboard', '/api/admin/customers', '/api/payments/admin/list', '/api/coupons']) {
      const res = await request(app).get(path).set('Authorization', `Bearer ${customerA}`);
      assert.equal(res.status, 403, path);
    }
  });

  test('the test-notification endpoint is admin only', async () => {
    const res = await request(app)
      .post(`/api/auth/test-notification/${new mongoose.Types.ObjectId()}`)
      .set('Authorization', `Bearer ${customerA}`);
    assert.equal(res.status, 403);
  });

  test("a customer cannot read another customer's payment status or tracking (IDOR)", async () => {
    const checkout = await startCheckout(customerA);
    assert.equal(checkout.status, 201);
    const orderId = checkout.body.orderId;

    const payment = await request(app).get(`/api/payments/status/${orderId}`).set('Authorization', `Bearer ${customerB}`);
    assert.equal(payment.status, 404);

    const own = await request(app).get(`/api/payments/status/${orderId}`).set('Authorization', `Bearer ${customerA}`);
    assert.equal(own.status, 200);

    const order = await Order.create({
      orderNumber: 'DDMB-TRACK-1', orderId: 'DDMB-TRACK-1', user: (await User.findOne({ email: 'a@example.com' }))._id,
      items: [], pricing: { subtotal: 1, totalAmount: 1, advanceAmount: 0, amountPaid: 0, remainingBalance: 1 }, subtotal: 1, totalAmount: 1,
      deliveryAddressSnapshot: { fullName: 'Private Person', mobileNumber: '9000000000' }
    });
    const tracking = await request(app).get(`/api/orders/tracking/${order.orderId}`).set('Authorization', `Bearer ${customerB}`);
    assert.equal(tracking.status, 404);
    assert.equal(tracking.body.deliveryAddressSnapshot, undefined);
  });
});

describe('Payments', () => {
  test('checkout price comes from the database, not the browser', async () => {
    const res = await startCheckout(customerA);
    assert.equal(res.status, 201);
    assert.equal(res.body.amount, 499);
  });

  test('items that are not real products are refused', async () => {
    const res = await startCheckout(customerA, {
      items: [{ product: 'fake-product', quantity: 1, unitPrice: 1, name: 'Free box' }]
    });
    assert.equal(res.status, 400);
  });

  test('hardcoded coupons are no longer accepted', async () => {
    const res = await startCheckout(customerA, { couponCode: 'WELCOME50' });
    assert.equal(res.status, 404);
  });

  test('database percentage coupons apply as a percentage at payment', async () => {
    await Coupon.create({ code: 'TENOFF', discountType: 'percentage', discountValue: 10, expiryDate: new Date(Date.now() + 86400000) });
    const res = await startCheckout(customerA, { couponCode: 'TENOFF' });
    assert.equal(res.status, 201);
    assert.equal(res.body.amount, 449); // 499 - 10% (49.9 rounded to 50)
  });

  test('expired coupons are refused at payment', async () => {
    await Coupon.create({ code: 'OLDONE', discountType: 'fixed', discountValue: 100, expiryDate: new Date(Date.now() - 86400000) });
    const res = await startCheckout(customerA, { couponCode: 'OLDONE' });
    assert.equal(res.status, 400);
  });

  test('an unsigned webhook cannot confirm an order', async () => {
    const checkout = await startCheckout(customerA);
    const orderId = checkout.body.orderId;
    cashfreeOrders.set(orderId, { order_status: 'ACTIVE', order_amount: 499 });

    const res = await request(app).post('/api/payments/webhook')
      .send({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: orderId }, payment: { payment_status: 'SUCCESS' } } });
    assert.equal(res.status, 401);
    assert.equal(await Order.countDocuments({ orderId }), 0);
  });

  test('a correctly signed webhook still needs Cashfree to confirm the payment', async () => {
    const checkout = await startCheckout(customerA);
    const orderId = checkout.body.orderId;
    cashfreeOrders.set(orderId, { order_status: 'ACTIVE', order_amount: 499 }); // not paid

    const raw = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: orderId }, payment: { payment_status: 'SUCCESS' } } });
    const { signature, timestamp } = signWebhook(raw);
    const res = await request(app).post('/api/payments/webhook')
      .set('Content-Type', 'application/json').set('x-webhook-signature', signature).set('x-webhook-timestamp', timestamp)
      .send(raw);
    assert.equal(res.status, 200);
    assert.equal(await Order.countDocuments({ orderId }), 0);
  });

  test('a paid order is created once, even when the webhook is replayed', async () => {
    const checkout = await startCheckout(customerA);
    const orderId = checkout.body.orderId;
    cashfreeOrders.set(orderId, { order_status: 'PAID', order_amount: 499 });

    const raw = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: orderId }, payment: { payment_status: 'SUCCESS', cf_payment_id: 'cfp_1' } } });
    const { signature, timestamp } = signWebhook(raw);
    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).post('/api/payments/webhook')
        .set('Content-Type', 'application/json').set('x-webhook-signature', signature).set('x-webhook-timestamp', timestamp)
        .send(raw);
      assert.equal(res.status, 200);
    }
    const verify = await request(app).get(`/api/payments/status/${orderId}`).set('Authorization', `Bearer ${customerA}`);
    assert.equal(verify.body.paymentStatus, 'PAID');
    assert.equal(await Order.countDocuments({ orderId }), 1);
  });

  test('a payment whose collected amount differs from the checkout is not confirmed', async () => {
    const checkout = await startCheckout(customerA);
    const orderId = checkout.body.orderId;
    cashfreeOrders.set(orderId, { order_status: 'PAID', order_amount: 1 });

    const res = await request(app).get(`/api/payments/status/${orderId}`).set('Authorization', `Bearer ${customerA}`);
    assert.notEqual(res.body.paymentStatus, 'PAID');
    assert.equal(await Order.countDocuments({ orderId }), 0);
  });

  test('the direct order endpoint prices from the database and ignores client discounts', async () => {
    const res = await request(app).post('/api/orders').set('Authorization', `Bearer ${customerB}`).send({
      items: [{ product: String(product._id), quantity: 2, unitPrice: 1 }],
      deliveryAddress: { fullName: 'B', mobileNumber: '9000000001' },
      couponDiscount: 5000,
      deliveryFee: -100
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.totalAmount, 998);
  });
});

describe('Content and uploads', () => {
  test('reviews are only marked as verified purchases for paying customers', async () => {
    const res = await request(app).post('/api/reviews').set('Authorization', `Bearer ${customerB}`)
      .send({ productId: String(product._id), rating: 5, comment: 'Great box' });
    assert.equal(res.status, 201);
    assert.equal(res.body.isVerifiedPurchase, false);
  });

  test('admins cannot upload SVG (script-capable) product images', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
    const res = await request(app).post('/api/products').set('Authorization', `Bearer ${adminUser}`)
      .send({ name: 'Bad image', price: 10, description: 'x', image: `data:image/svg+xml;base64,${svg}` });
    assert.equal(res.status, 400);
  });

  test('files that only claim to be PNG are refused', async () => {
    const fake = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');
    const res = await request(app).post('/api/products').set('Authorization', `Bearer ${adminUser}`)
      .send({ name: 'Fake png', price: 10, description: 'x', image: `data:image/png;base64,${fake}` });
    assert.equal(res.status, 400);
  });

  test('real PNG uploads still work', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64').toString('base64');
    const res = await request(app).post('/api/products').set('Authorization', `Bearer ${adminUser}`)
      .send({ name: 'Good image', price: 10, description: 'x', image: `data:image/png;base64,${png}` });
    assert.equal(res.status, 201);
  });
});
