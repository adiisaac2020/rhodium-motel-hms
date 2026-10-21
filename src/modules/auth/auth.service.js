const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../../database/db');
const config = require('../../config');
const auditService = require('../audit/audit.service');
const { ROLE_PERMISSIONS } = require('../../config/permissions');
const { AppError } = require('../../middleware/errorHandler');

class AuthService {
  login(email, password, { ipAddress = '127.0.0.1', userAgent = 'Web Client' } = {}) {
    if (!email || !password) {
      throw new AppError('Email and password are required.', 400, 'VALIDATION_ERROR');
    }

    const user = db.findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      auditService.log({
        action: 'AUTH_LOGIN_FAILED',
        entity: 'users',
        newValue: `Failed login attempt for non-existent email: ${email}`,
        ipAddress,
        userAgent
      });
      throw new AppError('Invalid credentials. Please verify email and password.', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.is_active) {
      auditService.log({
        userId: user.id,
        userName: user.name,
        action: 'AUTH_LOGIN_BLOCKED',
        entity: 'users',
        entityId: user.id,
        newValue: 'Attempted login by deactivated account',
        ipAddress,
        userAgent
      });
      throw new AppError('This user account has been deactivated. Please contact your manager or system administrator.', 403, 'ACCOUNT_DEACTIVATED');
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      auditService.log({
        userId: user.id,
        userName: user.name,
        action: 'AUTH_LOGIN_FAILED',
        entity: 'users',
        entityId: user.id,
        newValue: 'Incorrect password entered',
        ipAddress,
        userAgent
      });
      throw new AppError('Invalid credentials. Please verify email and password.', 401, 'INVALID_CREDENTIALS');
    }

    // Update last_login
    db.update('users', user.id, { last_login: new Date().toISOString() });

    // Generate JWT token
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    auditService.log({
      userId: user.id,
      userName: user.name,
      action: 'AUTH_LOGIN_SUCCESS',
      entity: 'users',
      entityId: user.id,
      newValue: `Successful login as ${user.role}`,
      ipAddress,
      userAgent
    });

    const permissions = ROLE_PERMISSIONS[user.role] || [];

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        last_login: user.last_login
      },
      permissions
    };
  }

  getCurrentUser(userId) {
    const user = db.findById('users', userId);
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const { password_hash, ...safeUser } = user;
    const permissions = ROLE_PERMISSIONS[user.role] || [];

    return {
      user: safeUser,
      permissions
    };
  }

  resetPassword(email, newPassword, { ipAddress = '127.0.0.1', userAgent = 'Web Client' } = {}) {
    if (!email || !newPassword) {
      throw new AppError('Email and new password are required.', 400, 'VALIDATION_ERROR');
    }

    if (newPassword.length < 6) {
      throw new AppError('New password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
    }

    const user = db.findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      throw new AppError('No staff account found with this email address.', 404, 'USER_NOT_FOUND');
    }

    const salt = bcrypt.genSaltSync(10);
    const password_hash = bcrypt.hashSync(newPassword, salt);

    db.update('users', user.id, { password_hash });

    auditService.log({
      userId: user.id,
      userName: user.name,
      action: 'PASSWORD_RESET',
      entity: 'users',
      entityId: user.id,
      newValue: `Staff password reset for ${user.email}`,
      ipAddress,
      userAgent
    });

    return {
      success: true,
      message: `Password reset successfully for ${user.email}. You can now sign in with your new password.`
    };
  }

  changePassword(userId, currentPassword, newPassword, { ipAddress = '127.0.0.1', userAgent = 'Web Client' } = {}) {
    if (!currentPassword || !newPassword) {
      throw new AppError('Current password and new password are required.', 400, 'VALIDATION_ERROR');
    }

    if (newPassword.length < 6) {
      throw new AppError('New password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
    }

    const user = db.findById('users', userId);
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    const isMatch = bcrypt.compareSync(currentPassword, user.password_hash);
    if (!isMatch) {
      throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
    }

    const salt = bcrypt.genSaltSync(10);
    const password_hash = bcrypt.hashSync(newPassword, salt);

    db.update('users', user.id, { password_hash });

    auditService.log({
      userId: user.id,
      userName: user.name,
      action: 'PASSWORD_CHANGED',
      entity: 'users',
      entityId: user.id,
      newValue: 'User changed their account password',
      ipAddress,
      userAgent
    });

    return {
      success: true,
      message: 'Password changed successfully.'
    };
  }
}

module.exports = new AuthService();
