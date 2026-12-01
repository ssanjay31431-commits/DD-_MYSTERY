const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }
  return process.env.JWT_SECRET;
};

// A password change invalidates every token issued before it.
const isTokenRevoked = (user, decoded) => {
  if (!user.passwordChangedAt || !decoded.iat) return false;
  return decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime();
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token || token.length > 2048 || token === 'undefined' || token === 'null' || token === '[object Object]') {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    } catch (verifyError) {
      if (verifyError.name === 'TokenExpiredError') {
        console.error('[AuthMiddleware] Token error: jwt expired');
        return res.status(401).json({
          success: false,
          message: 'Your session expired. Please login again.',
          code: 'TOKEN_EXPIRED'
        });
      }
      console.error('[AuthMiddleware] Token error:', verifyError.name);
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
        code: 'INVALID_TOKEN'
      });
    }

    const userId = decoded.id || decoded.userId || decoded._id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'INVALID_TOKEN'
      });
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found',
        code: 'USER_NOT_FOUND'
      });
    }

    if (isTokenRevoked(user, decoded)) {
      return res.status(401).json({
        success: false,
        message: 'Your session expired. Please login again.',
        code: 'TOKEN_EXPIRED'
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error('[AuthMiddleware] Exception error:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Authentication failed',
      code: 'AUTH_ERROR'
    });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      if (token && token !== 'undefined' && token !== 'null' && token !== '[object Object]') {
        const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
        const userId = decoded.id || decoded.userId || decoded._id;
        if (userId) {
          const user = await User.findById(userId).select('-password');
          if (user && !isTokenRevoked(user, decoded)) req.user = user;
        }
      }
    }
    next();
  } catch (error) {
    next();
  }
};

const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: 'Forbidden, Admin access required',
      code: 'ADMIN_REQUIRED'
    });
  }
};

module.exports = { protect, optionalAuth, admin };
