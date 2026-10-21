const frontOfficeService = require('./frontoffice.service');

class FrontOfficeController {
  getActiveStays(req, res, next) {
    try {
      const stays = frontOfficeService.getActiveStays();
      res.json({ success: true, data: stays });
    } catch (err) {
      next(err);
    }
  }

  checkIn(req, res, next) {
    try {
      const { reservation_id, occupancy_count, deposit_amount, payment_method, payment_ref, notes } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = frontOfficeService.checkInReservation(
        reservation_id,
        {
          occupancyCount: occupancy_count,
          depositAmount: deposit_amount,
          paymentMethod: payment_method,
          paymentRef: payment_ref,
          notes
        },
        req.user,
        { ipAddress, userAgent }
      );

      res.status(200).json({
        success: true,
        data: result,
        message: `Guest successfully checked in to Room ${result.room.room_number}.`
      });
    } catch (err) {
      next(err);
    }
  }

  walkIn(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = frontOfficeService.processWalkIn(req.body, req.user, { ipAddress, userAgent });

      res.status(201).json({
        success: true,
        data: result,
        message: `Walk-in guest successfully checked in to Room ${result.room.room_number}.`
      });
    } catch (err) {
      next(err);
    }
  }

  checkOut(req, res, next) {
    try {
      const { payment_amount, payment_method, payment_ref, override_reason } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = frontOfficeService.checkOutStay(
        req.params.id,
        {
          paymentAmount: payment_amount,
          paymentMethod: payment_method,
          paymentRef: payment_ref,
          overrideReason: override_reason
        },
        req.user,
        { ipAddress, userAgent }
      );

      res.json({
        success: true,
        data: result,
        message: `Guest checked out of Room ${result.room.room_number}. Room marked Dirty for housekeeping.`
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new FrontOfficeController();
