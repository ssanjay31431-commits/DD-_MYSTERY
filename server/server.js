const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { sanitizeRequest, hideServerErrorDetails, apiLimiter } = require('./middleware/securityMiddleware');

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

const app = express();
// Railway / Vercel sit one proxy hop in front of the app; req.ip then reflects the real client.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers. The API only serves JSON (and product images, which set their own policy).
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"]
    }
  },
  // Product images are embedded by the storefront on another origin; OAuth popups postMessage back.
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true }
}));

// Keep the existing production origins and add deployment-specific frontend origins via CORS_ORIGINS.
const allowedOrigins = [
  'https://www.ddmarket.shop',
  'https://ddmarket.shop',
  'https://dd-mystery.vercel.app',
  'https://dd-mystery-rvt6.vercel.app'
];

// Local dev servers are only trusted outside production.
if (!isProduction) {
  allowedOrigins.push('http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000');
}

if (process.env.CORS_ORIGINS) {
  allowedOrigins.push(...process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean));
}

if (process.env.CLIENT_URL) {
  const envOrigin = process.env.CLIENT_URL.trim().replace(/\/$/, '');
  if (!allowedOrigins.includes(envOrigin)) {
    allowedOrigins.push(envOrigin);
  }
}

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const error = new Error('Origin not allowed by CORS');
    error.status = 403;
    return callback(error);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With', 'x-api-version'],
  maxAge: 600,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(hideServerErrorDetails);

// Body size: only admin product writes carry base64 images; everything else stays small.
const keepWebhookRawBody = (req, res, buffer) => {
  if (req.originalUrl.split('?')[0] === '/api/payments/webhook') {
    req.rawBody = buffer.toString('utf8');
  }
};
const largeJson = express.json({ limit: '15mb', verify: keepWebhookRawBody });
const defaultJson = express.json({ limit: '1mb', verify: keepWebhookRawBody });
app.use((req, res, next) => {
  const isProductWrite = req.path.startsWith('/api/products') && ['POST', 'PUT'].includes(req.method);
  return (isProductWrite ? largeJson : defaultJson)(req, res, next);
});
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(sanitizeRequest);

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
} else {
  morgan.token('path', (req) => req.path);
  app.use(morgan(':method :path :status :response-time ms'));
}

// API Health Check
app.get('/', (req, res) => {
  res.json({
    status: 'API Active',
    brand: 'DD MYSTERY BOX',
    tagline: 'Your Birthday. Your Theme. Your Surprise!',
    version: '2.0.0'
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/ready', async (req, res, next) => {
  try {
    await connectDB();
    res.json({ status: 'ready', database: 'connected' });
  } catch (error) {
    error.status = 503;
    next(error);
  }
});

app.use('/api', apiLimiter);

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// API Routes Mapping
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/themes', require('./routes/themeRoutes'));
app.use('/api/cart', require('./routes/cartRoutes'));
app.use('/api/addresses', require('./routes/addressRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/wishlist', require('./routes/wishlistRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/rewards', require('./routes/rewardRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));

// 404 & Error Handler
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection Intercepted]', {
    name: reason instanceof Error ? reason.name : typeof reason
  });
});

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception Intercepted]', {
    name: err.name || 'Error',
    code: typeof err.code === 'number' || /^[A-Z0-9_-]+$/i.test(String(err.code || '')) ? err.code : undefined
  });
});

if (isProduction && !process.env.GOOGLE_CLIENT_ID) {
  console.warn('[Security] GOOGLE_CLIENT_ID is not set: Google sign-in will be rejected.');
}

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[DD Mystery Box Server] Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

module.exports = app;
