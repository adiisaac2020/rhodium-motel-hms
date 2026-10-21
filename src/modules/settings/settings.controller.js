const settingsService = require('./settings.service');

class SettingsController {
  getSettings(req, res, next) {
    try {
      const data = settingsService.getAllSettings();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  updateSettings(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const data = settingsService.updateSettings(req.body, req.user, { ipAddress, userAgent });
      res.json({ success: true, data, message: 'Hotel settings saved successfully.' });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new SettingsController();
