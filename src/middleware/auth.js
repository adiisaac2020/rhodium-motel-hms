const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../database/db');
const { AppError } = require('./errorHandler');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Missing or malformed token.', 401, 'UNAUTHORIZED'));
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    const user = db.findById('users', decoded.id);

    if (!user) {
      return next(new AppError('User session invalid or user no longer exists.', 401, 'UNAUTHORIZED'));
    }

    if (!user.is_active) {
      return next(new AppError('User account has been deactivated. Please contact administrator.', 403, 'ACCOUNT_DEACTIVATED'));
    }

    // Attach user (without password_hash) to req
    const { password_hash, ...safeUser } = user;
    req.user = safeUser;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please log in again.', 401, 'TOKEN_EXPIRED'));
    }
    return next(new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN'));
  }
}

module.exports = { authenticate };
