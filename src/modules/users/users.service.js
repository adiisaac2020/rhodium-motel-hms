const bcrypt = require('bcryptjs');
const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const { AppError } = require('../../middleware/errorHandler');

class UsersService {
  getAllUsers() {
    const users = db.find('users');
    return users.map(u => {
      const { password_hash, ...safe } = u;
      return safe;
    });
  }

  getUserById(id) {
    const user = db.findById('users', id);
    if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    const { password_hash, ...safe } = user;
    return safe;
  }

  createUser(userData, currentUser, { ipAddress, userAgent } = {}) {
    const { name, email, password, role, phone } = userData;

    if (!name || !email || !password || !role) {
      throw new AppError('Name, email, password, and role are required.', 400, 'VALIDATION_ERROR');
    }

    const validRoles = ['admin', 'manager', 'accountant', 'receptionist'];
    if (!validRoles.includes(role)) {
      throw new AppError(`Invalid role. Allowed roles are: ${validRoles.join(', ')}`, 400, 'INVALID_ROLE');
    }

    const existing = db.findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      throw new AppError('A user with this email address already exists.', 409, 'EMAIL_EXISTS');
    }

    const salt = bcrypt.genSaltSync(10);
    const password_hash = bcrypt.hashSync(password, salt);

    const newUser = db.insert('users', {
      name,
      email: email.toLowerCase(),
      password_hash,
      role,
      phone: phone || '',
      is_active: true,
      last_login: null
    });

    auditService.log({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'USER_CREATED',
      entity: 'users',
      entityId: newUser.id,
      newValue: { name, email: newUser.email, role },
      ipAddress,
      userAgent
    });

    const { password_hash: _, ...safeUser } = newUser;
    return safeUser;
  }

  updateUser(id, updates, currentUser, { ipAddress, userAgent } = {}) {
    const user = db.findById('users', id);
    if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

    const updateFields = {};
    if (updates.name) updateFields.name = updates.name;
    if (updates.phone !== undefined) updateFields.phone = updates.phone;
    if (updates.is_active !== undefined) updateFields.is_active = Boolean(updates.is_active);

    if (updates.role) {
      const validRoles = ['admin', 'manager', 'accountant', 'receptionist'];
      if (!validRoles.includes(updates.role)) {
        throw new AppError('Invalid role specified.', 400, 'INVALID_ROLE');
      }
      updateFields.role = updates.role;
    }

    if (updates.password) {
      if (updates.password.length < 6) {
        throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
      }
      const salt = bcrypt.genSaltSync(10);
      updateFields.password_hash = bcrypt.hashSync(updates.password, salt);
    }

    const updatedUser = db.update('users', id, updateFields);

    auditService.log({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'USER_UPDATED',
      entity: 'users',
      entityId: id,
      oldValue: { name: user.name, role: user.role, is_active: user.is_active },
      newValue: { name: updatedUser.name, role: updatedUser.role, is_active: updatedUser.is_active },
      ipAddress,
      userAgent
    });

    const { password_hash: _, ...safeUser } = updatedUser;
    return safeUser;
  }
}

module.exports = new UsersService();
