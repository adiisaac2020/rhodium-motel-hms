const authService = require('./auth.service');

class AuthController {
  login(req, res, next) {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'] || 'Web Client';

      const result = authService.login(email, password, { ipAddress, userAgent });
      res.json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  me(req, res, next) {
    try {
      const result = authService.getCurrentUser(req.user.id);
      res.json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  logout(req, res) {
    // JWT is stateless; client removes token. Log for audit if authenticated.
    res.json({
      success: true,
      message: 'Logged out successfully.'
    });
  }

  resetPassword(req, res, next) {
    try {
      const email = req.body.email;
      const new_password = req.body.new_password || req.body.newPassword;
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'] || 'Web Client';

      const result = authService.resetPassword(email, new_password, { ipAddress, userAgent });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  changePassword(req, res, next) {
    try {
      const current_password = req.body.current_password || req.body.currentPassword;
      const new_password = req.body.new_password || req.body.newPassword;
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'] || 'Web Client';

      const result = authService.changePassword(req.user.id, current_password, new_password, { ipAddress, userAgent });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AuthController();
