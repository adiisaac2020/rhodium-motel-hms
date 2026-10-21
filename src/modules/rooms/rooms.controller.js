const roomsService = require('./rooms.service');

class RoomsController {
  getAllRooms(req, res, next) {
    try {
      const rooms = roomsService.getAllRooms(req.query);
      res.json({ success: true, data: rooms });
    } catch (err) {
      next(err);
    }
  }

  getRoomById(req, res, next) {
    try {
      const room = roomsService.getRoomById(req.params.id);
      res.json({ success: true, data: room });
    } catch (err) {
      next(err);
    }
  }

  getRateHistory(req, res, next) {
    try {
      const history = roomsService.getRoomRateHistory(req.params.id);
      res.json({ success: true, data: history });
    } catch (err) {
      next(err);
    }
  }

  getStatusHistory(req, res, next) {
    try {
      const history = roomsService.getRoomStatusHistory(req.params.id);
      res.json({ success: true, data: history });
    } catch (err) {
      next(err);
    }
  }

  createRoom(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const room = roomsService.createRoom(req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({ success: true, data: room, message: 'Room created successfully.' });
    } catch (err) {
      next(err);
    }
  }

  updateRoom(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const room = roomsService.updateRoom(req.params.id, req.body, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: room, message: 'Room updated successfully.' });
    } catch (err) {
      next(err);
    }
  }

  updatePrice(req, res, next) {
    try {
      const { new_price, reason } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const room = roomsService.updateRoomPrice(req.params.id, new_price, reason, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: room, message: 'Room rate updated and archived in rate history.' });
    } catch (err) {
      next(err);
    }
  }

  updateStatus(req, res, next) {
    try {
      const { status, notes } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const room = roomsService.updateRoomStatus(req.params.id, status, notes, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: room, message: `Room status updated to '${status}'.` });
    } catch (err) {
      next(err);
    }
  }

  checkAvailability(req, res, next) {
    try {
      const { check_in, check_out, exclude_reservation_id } = req.query;
      const availableRooms = roomsService.getAvailableRoomsForDates(check_in, check_out, exclude_reservation_id);
      res.json({
        success: true,
        data: {
          check_in,
          check_out,
          available_count: availableRooms.length,
          rooms: availableRooms
        }
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new RoomsController();
