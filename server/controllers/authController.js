const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { OAuth2Client } = require('google-auth-library');
const { isEmail, isPlainString } = require('../middleware/securityMiddleware');

const cleanClientId = (raw) => String(raw || '').trim().replace(/^["']|["']$/g, '').trim();

const getAllowedGoogleAudiences = () => {
  const combined = [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_IDS]
    .filter(Boolean)
    .join(',');
  return [...new Set(combined.split(',').map(cleanClientId).filter(Boolean))];
};

let cachedClient = null;
let cachedClientId = '';
const getGoogleClient = (primaryClientId) => {
  if (!cachedClient || cachedClientId !== primaryClientId) {
    cachedClient = new OAuth2Client(primaryClientId);
    cachedClientId = primaryClientId;
  }
  return cachedClient;
};

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const isAcceptablePassword = (value) =>
  typeof value === 'string' && value.length >= MIN_PASSWORD_LENGTH && value.length <= MAX_PASSWORD_LENGTH;
const PASSWORD_RULE_MESSAGE = `Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters long`;

const SERVER_ERROR = 'Something went wrong. Please try again.';
const logAuthError = (operation, error) => console.error(`[Auth] ${operation}`, { name: error?.name || 'Error' });

// @desc Register a new user (Email + Password)
// @route POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }
    if (!isPlainString(name, 100) || !name.trim()) {
      return res.status(400).json({ message: 'Please enter a valid name' });
    }
    if (!isEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (phone !== undefined && phone !== null && !isPlainString(String(phone), 20)) {
      return res.status(400).json({ message: 'Please enter a valid phone number' });
    }
    if (!isAcceptablePassword(password)) {
      return res.status(400).json({ message: PASSWORD_RULE_MESSAGE });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : '',
      password,
      role: 'customer',
      profileImage: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=8b5cf6&color=fff`,
      authProviders: [{ provider: 'email', providerId: normalizedEmail }]
    });

    if (user) {
      const token = generateToken(user._id);

      res.cookie('jwt', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 30 * 24 * 60 * 60 * 1000
      });

      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        profileImage: user.profileImage,
        role: user.role,
        token
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    logAuthError('Register failed', error);
    res.status(500).json({ message: SERVER_ERROR });
  }
};

// @desc Auth user & get token (Email + Password)
// @route POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password || password.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ message: 'Please enter your email and password' });
    }
    const normalizedEmail = email.toLowerCase().trim();

    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const configuredAdminPassword = process.env.ADMIN_PASSWORD;
    if (
      configuredAdminEmail &&
      configuredAdminPassword &&
      normalizedEmail === configuredAdminEmail &&
      password === configuredAdminPassword
    ) {
      const adminAccount = await User.findOne({ email: configuredAdminEmail });
      if (!adminAccount) {
        await User.create({
          name: process.env.ADMIN_NAME || 'DD Mystery Admin',
          email: configuredAdminEmail,
          phone: '',
          password: configuredAdminPassword,
          role: 'admin',
          profileImage: 'https://ui-avatars.com/api/?name=DD+Admin&background=8b5cf6&color=fff',
          authProviders: [{ provider: 'email', providerId: configuredAdminEmail }]
        });
      }
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (user && (await user.matchPassword(password))) {
      user.lastLoginAt = new Date();
      await user.save();

      const token = generateToken(user._id);

      res.cookie('jwt', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 30 * 24 * 60 * 60 * 1000
      });

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        profileImage: user.profileImage,
        role: user.role,
        token
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    logAuthError('Login failed', error);
    res.status(500).json({ message: SERVER_ERROR });
  }
};

// @desc Public Google OAuth Client ID so frontend always requests tokens matching backend audience
// @route GET /api/auth/google-config
const getGoogleConfig = (req, res) => {
  const audiences = getAllowedGoogleAudiences();
  res.set('Cache-Control', 'no-store');
  res.json({ clientId: audiences[0] || '' });
};

// @desc Authenticate with Google OAuth 2.0 / ID Token
// @route POST /api/auth/google
const googleAuth = async (req, res) => {
  try {
    const { idToken, credential } = req.body;
    const tokenToVerify = idToken || credential;

    if (typeof tokenToVerify !== 'string' || !tokenToVerify || tokenToVerify.length > 4096) {
      return res.status(400).json({ message: 'Google credential / ID token is required' });
    }

    const audiences = getAllowedGoogleAudiences();
    if (audiences.length === 0) {
      console.error('[Auth] Google sign-in attempted but GOOGLE_CLIENT_ID is not configured');
      return res.status(503).json({ message: 'Google sign-in is not available right now' });
    }

    // Only a token whose signature, issuer, audience and expiry Google's library accepts is trusted.
    let payload = null;
    try {
      const client = getGoogleClient(audiences[0]);
      const ticket = await client.verifyIdToken({
        idToken: tokenToVerify,
        audience: audiences.length === 1 ? audiences[0] : audiences
      });
      payload = ticket.getPayload();
    } catch (err) {
      const msg = String(err?.message || '');
      const reason = /audience|recipient/i.test(msg)
        ? 'audience_mismatch'
        : /late|expired|exp/i.test(msg)
          ? 'token_expired'
          : /signature|pem|jwt/i.test(msg)
            ? 'invalid_signature'
            : 'verification_error';
      console.warn('[Auth] Google ID token rejected', { name: err?.name || 'Error', reason });
      const userMessage = reason === 'token_expired'
        ? 'Google sign-in session expired. Please click Continue with Google again.'
        : 'Google sign-in could not be verified. Please try again.';
      return res.status(401).json({ message: userMessage });
    }

    if (!payload || !payload.email || !payload.sub) {
      return res.status(400).json({ message: 'Invalid Google authentication token payload' });
    }
    if (payload.email_verified === false) {
      return res.status(401).json({ message: 'Please verify your Google email address first' });
    }

    const googleSub = payload.sub;
    const email = payload.email;
    const name = payload.name || payload.given_name || 'Google Customer';
    const picture = payload.picture || '';

    const normalizedEmail = email.toLowerCase().trim();

    // 2. Search database by googleId or normalized email
    let user = await User.findOne({
      $or: [{ googleId: googleSub }, { email: normalizedEmail }]
    });

    if (user) {
      // Safe Account Linking: Connect googleId if account existed via email
      if (!user.googleId) {
        user.googleId = googleSub;
      }

      const hasGoogleProvider = user.authProviders.some((p) => p.provider === 'google');
      if (!hasGoogleProvider) {
        user.authProviders.push({ provider: 'google', providerId: googleSub });
      }

      if (picture && (!user.profileImage || user.profileImage.includes('ui-avatars'))) {
        user.profileImage = picture;
      }

      user.lastLoginAt = new Date();
      await user.save();
    } else {
      // Create new customer account for Google user
      user = await User.create({
        name: name,
        email: normalizedEmail,
        googleId: googleSub,
        profileImage: picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=8b5cf6&color=fff`,
        role: 'customer',
        authProviders: [{ provider: 'google', providerId: googleSub }],
        isVerified: true,
        lastLoginAt: new Date()
      });
    }

    const token = generateToken(user._id);

    res.cookie('jwt', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000
    });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      profileImage: user.profileImage,
      role: user.role,
      token
    });
  } catch (error) {
    logAuthError('Google sign-in failed', error);
    res.status(500).json({ message: SERVER_ERROR });
  }
};

// @desc Get user profile
// @route GET /api/auth/profile
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -passwordChangedAt');
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    logAuthError('Get profile failed', error);
    res.status(500).json({ message: SERVER_ERROR });
  }
};

// @desc Update user profile
// @route PUT /api/auth/profile
const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      const { name, phone, profileImage, password, currentPassword } = req.body;

      if (name !== undefined && name !== '' && (!isPlainString(name, 100) || !name.trim())) {
        return res.status(400).json({ message: 'Please enter a valid name' });
      }
      if (phone !== undefined && phone !== '' && !isPlainString(String(phone), 20)) {
        return res.status(400).json({ message: 'Please enter a valid phone number' });
      }
      if (profileImage !== undefined && profileImage !== '' &&
          !(isPlainString(profileImage, 2048) && /^https:\/\//i.test(profileImage))) {
        return res.status(400).json({ message: 'Profile image must be an https URL' });
      }

      user.name = name ? name.trim() : user.name;
      user.phone = phone ? String(phone).trim() : user.phone;
      user.profileImage = profileImage || user.profileImage;

      if (password) {
        if (!isAcceptablePassword(password)) {
          return res.status(400).json({ message: PASSWORD_RULE_MESSAGE });
        }
        // Accounts that already have a password must prove they know it before changing it.
        if (user.password && !(await user.matchPassword(currentPassword))) {
          return res.status(401).json({ message: 'Current password is incorrect' });
        }
        user.password = password;
      }

      const updatedUser = await user.save();
      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        profileImage: updatedUser.profileImage,
        role: updatedUser.role,
        // A password change revokes older tokens, so hand back a fresh one.
        ...(password ? { token: generateToken(updatedUser._id) } : {})
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    logAuthError('Update profile failed', error);
    res.status(500).json({ message: SERVER_ERROR });
  }
};

module.exports = { registerUser, loginUser, googleAuth, getGoogleConfig, getUserProfile, updateUserProfile };
