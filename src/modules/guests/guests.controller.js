const guestsService = require('./guests.service');

class GuestsController {
  getAllGuests(req, res, next) {
    try {
      const { search, limit, offset } = req.query;
      const result = guestsService.getAllGuests({
        search,
        limit: limit ? parseInt(limit, 10) : 50,
        offset: offset ? parseInt(offset, 10) : 0
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  getGuestById(req, res, next) {
    try {
      const guest = guestsService.getGuestById(req.params.id);
      res.json({ success: true, data: guest });
    } catch (err) {
      next(err);
    }
  }

  createGuest(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const guest = guestsService.createGuest(req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({ success: true, data: guest, message: 'Guest registered successfully.' });
    } catch (err) {
      next(err);
    }
  }

  updateGuest(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const guest = guestsService.updateGuest(req.params.id, req.body, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: guest, message: 'Guest details updated.' });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new GuestsController();
