const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const authProviderSchema = new mongoose.Schema({
  provider: {
    type: String,
    enum: ['email', 'google'],
    default: 'email'
  },
  providerId: {
    type: String,
    default: null
  }
}, { _id: false });

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      default: ''
    },
    password: {
      type: String,
      default: '' // Optional for Google Auth users
    },
    googleId: {
      type: String,
      default: null,
      index: true
    },
    profileImage: {
      type: String,
      default: ''
    },
    authProviders: [authProviderSchema],
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer'
    },
    isVerified: {
      type: Boolean,
      default: true
    },
    lastLoginAt: {
      type: Date,
      default: Date.now
    },
    // Tokens issued before this moment are rejected (set when a password changes).
    passwordChangedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Encrypt password using bcrypt before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  if (!this.isNew) {
    // Back-date by a second so the token issued alongside this change stays valid.
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }
  next();
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password || typeof enteredPassword !== 'string' || enteredPassword.length > 200) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index({ role: 1, createdAt: -1 });

module.exports = mongoose.model('User', userSchema);
