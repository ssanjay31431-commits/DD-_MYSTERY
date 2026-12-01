const jwt = require('jsonwebtoken');

const generateToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is required');
  }
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign({ id: String(id) }, secret, {
    expiresIn,
    algorithm: 'HS256'
  });
};

module.exports = generateToken;
module.exports.generateToken = generateToken;
