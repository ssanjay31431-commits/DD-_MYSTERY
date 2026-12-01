const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

/* ----------------------------------------------------------------------------
 * NoSQL injection guard
 * Strips object keys that MongoDB would treat as operators ($gt, $where, ...)
 * or as dotted paths from everything a client controls. Values are untouched,
 * so ordinary strings, numbers, arrays and nested objects pass through.
 * ------------------------------------------------------------------------- */
const MAX_DEPTH = 20;

const stripDangerousKeys = (value, depth = 0) => {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') return value;
  if (Buffer.isBuffer(value)) return value;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = stripDangerousKeys(value[i], depth + 1);
    }
    return value;
  }

  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      delete value[key];
    } else {
      value[key] = stripDangerousKeys(value[key], depth + 1);
    }
  }
  return value;
};

const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') stripDangerousKeys(req.body);
  if (req.params && typeof req.params === 'object') stripDangerousKeys(req.params);
  if (req.query && typeof req.query === 'object') stripDangerousKeys(req.query);
  next();
};

/* ----------------------------------------------------------------------------
 * Generic error bodies in production
 * Many controllers reply with `error.message` on failures. For 5xx responses
 * in production, replace that text so internal details never reach clients.
 * ------------------------------------------------------------------------- */
const GENERIC_5XX = 'The server could not complete the request';

const hideServerErrorDetails = (req, res, next) => {
  if (process.env.NODE_ENV !== 'production') return next();
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 500 && body && typeof body === 'object' && !Array.isArray(body)) {
      const safe = { ...body };
      if ('message' in safe) safe.message = GENERIC_5XX;
      if ('error' in safe) safe.error = GENERIC_5XX;
      delete safe.stack;
      return originalJson(safe);
    }
    return originalJson(body);
  };
  next();
};

/* ----------------------------------------------------------------------------
 * Rate limiting
 * Counters are kept in process memory. On a single Railway instance this is
 * exact; behind several instances each keeps its own count (still a useful cap).
 * ------------------------------------------------------------------------- */
const limiterDefaults = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.DISABLE_RATE_LIMIT === 'true'
};

const tooMany = (message) => ({ message, code: 'RATE_LIMITED' });

// Broad ceiling for every /api call from one IP.
const apiLimiter = rateLimit({
  ...limiterDefaults,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_API_MAX) || 600,
  message: tooMany('Too many requests. Please slow down and try again shortly.')
});

// Login brute force: failed attempts per IP + email. Successful logins do not count.
const loginLimiter = rateLimit({
  ...limiterDefaults,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_LOGIN_MAX) || 8,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
    return `${ipKeyGenerator(req.ip)}|${email}`;
  },
  message: tooMany('Too many failed login attempts. Please wait 15 minutes and try again.')
});

// Account creation and Google sign-in per IP.
const authLimiter = rateLimit({
  ...limiterDefaults,
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_AUTH_MAX) || 20,
  message: tooMany('Too many attempts. Please try again later.')
});

// Checkout session creation, coupon checks, reviews and other writes that cost money or spam.
const sensitiveWriteLimiter = rateLimit({
  ...limiterDefaults,
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_SENSITIVE_MAX) || 30,
  message: tooMany('Too many requests. Please try again in a few minutes.')
});

/* ----------------------------------------------------------------------------
 * Small validators shared by controllers
 * ------------------------------------------------------------------------- */
const isObjectId = (value) => typeof value === 'string' && /^[0-9a-fA-F]{24}$/.test(value);
const isPlainString = (value, max = 1000) => typeof value === 'string' && value.length <= max;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isEmail = (value) => typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value.trim());
const isOrderReference = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);

const sameId = (a, b) => Boolean(a && b) && String(a._id || a) === String(b._id || b);

module.exports = {
  sanitizeRequest,
  hideServerErrorDetails,
  apiLimiter,
  loginLimiter,
  authLimiter,
  sensitiveWriteLimiter,
  stripDangerousKeys,
  isObjectId,
  isPlainString,
  isEmail,
  isOrderReference,
  sameId
};
