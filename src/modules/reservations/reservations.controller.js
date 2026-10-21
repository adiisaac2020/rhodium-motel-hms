const reservationsService = require('./reservations.service');

class ReservationsController {
  getAllReservations(req, res, next) {
    try {
      const reservations = reservationsService.getAllReservations(req.query);
      res.json({ success: true, data: reservations });
    } catch (err) {
      next(err);
    }
  }

  getReservationById(req, res, next) {
    try {
      const reservation = reservationsService.getReservationById(req.params.id);
      res.json({ success: true, data: reservation });
    } catch (err) {
      next(err);
    }
  }

  createReservation(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const reservation = reservationsService.createReservation(req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({
        success: true,
        data: reservation,
        message: `Reservation ${reservation.reservation_code} confirmed.`
      });
    } catch (err) {
      next(err);
    }
  }

  cancelReservation(req, res, next) {
    try {
      const { reason } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const result = reservationsService.cancelReservation(req.params.id, reason, req.user, { ipAddress, userAgent });
      res.json({
        success: true,
        data: result,
        message: 'Reservation cancelled successfully.'
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReservationsController();
