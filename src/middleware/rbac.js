const { hasPermission } = require('../config/permissions');
const { AppError } = require('./errorHandler');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Role '${req.user.role}' does not have sufficient privileges for this operation.`,
          403,
          'FORBIDDEN'
        )
      );
    }

    next();
  };
}

function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const userRole = req.user.role;
    const hasAll = requiredPermissions.every(perm => hasPermission(userRole, perm));

    if (!hasAll) {
      return next(
        new AppError(
          `Permission denied. Role '${userRole}' lacks required permissions: [${requiredPermissions.join(', ')}]`,
          403,
          'PERMISSION_DENIED'
        )
      );
    }

    next();
  };
}

module.exports = {
  requireRole,
  requirePermission
};
