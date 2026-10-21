const usersService = require('./users.service');

class UsersController {
  getAllUsers(req, res, next) {
    try {
      const users = usersService.getAllUsers();
      res.json({ success: true, data: users });
    } catch (err) {
      next(err);
    }
  }

  getUserById(req, res, next) {
    try {
      const user = usersService.getUserById(req.params.id);
      res.json({ success: true, data: user });
    } catch (err) {
      next(err);
    }
  }

  createUser(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const user = usersService.createUser(req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({ success: true, data: user, message: 'User created successfully.' });
    } catch (err) {
      next(err);
    }
  }

  updateUser(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const user = usersService.updateUser(req.params.id, req.body, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: user, message: 'User updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new UsersController();
