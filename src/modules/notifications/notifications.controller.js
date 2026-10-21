const notificationsService = require('./notifications.service');

class NotificationsController {
  async getDueCheckouts(req, res, next) {
    try {
      const data = notificationsService.getDueCheckouts();
      res.json({
        success: true,
        count: data.filter(d => d.is_due_today || d.is_overdue).length,
        total_active: data.length,
        data
      });
    } catch (err) {
      next(err);
    }
  }

  async sendCheckoutAlert(req, res, next) {
    try {
      const { stay_id } = req.body;
      if (!stay_id) {
        return res.status(400).json({ error: 'stay_id is required' });
      }
      const result = notificationsService.sendCheckoutAlert(stay_id, req.user);
      res.json({
        success: true,
        message: `Checkout reminder SMS and Email sent to ${result.guest_name} (${result.phone})`,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  async sendCheckoutAlertAll(req, res, next) {
    try {
      const result = notificationsService.sendCheckoutAlertAll(req.user);
      res.json({
        success: true,
        message: `Checkout alerts dispatched to ${result.alerts_sent} of ${result.total_due} due guests`,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  async sendReceiptNotification(req, res, next) {
    try {
      const { payment_id } = req.body;
      if (!payment_id) {
        return res.status(400).json({ error: 'payment_id is required' });
      }
      const result = notificationsService.sendReceiptNotification(payment_id, req.user);
      res.json({
        success: true,
        message: `Payment receipt SMS and Email sent to ${result.guest_name} (${result.phone})`,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  async sendReservationNotification(req, res, next) {
    try {
      const { reservation_id } = req.body;
      if (!reservation_id) {
        return res.status(400).json({ error: 'reservation_id is required' });
      }
      const result = notificationsService.sendReservationConfirmation(reservation_id, req.user);
      res.json({
        success: true,
        message: `Booking confirmation SMS and Email sent to ${result.guest_name} (${result.phone})`,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  async sendInvoiceNotification(req, res, next) {
    try {
      const { invoice_id } = req.body;
      if (!invoice_id) {
        return res.status(400).json({ error: 'invoice_id is required' });
      }
      const result = notificationsService.sendInvoiceNotification(invoice_id, req.user);
      res.json({
        success: true,
        message: `Invoice dispatch notification sent to ${result.guest_name} (${result.phone})`,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }

  async getHistory(req, res, next) {
    try {
      const history = notificationsService.getNotificationHistory();
      res.json({
        success: true,
        count: history.length,
        data: history
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new NotificationsController();
