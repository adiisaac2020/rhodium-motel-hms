const billingService = require('./billing.service');

class BillingController {
  getAllFolios(req, res, next) {
    try {
      const folios = billingService.getAllFolios(req.query);
      res.json({ success: true, data: folios });
    } catch (err) {
      next(err);
    }
  }

  getFolioById(req, res, next) {
    try {
      const folio = billingService.getFolioById(req.params.id);
      res.json({ success: true, data: folio });
    } catch (err) {
      next(err);
    }
  }

  addCharge(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const result = billingService.addCharge(req.params.id, req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({ success: true, data: result, message: 'Charge posted to folio.' });
    } catch (err) {
      next(err);
    }
  }

  addPayment(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const result = billingService.addPayment(req.params.id, req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({
        success: true,
        data: result,
        message: `Payment of ${result.payment.amount} recorded successfully.`
      });
    } catch (err) {
      next(err);
    }
  }

  applyDiscount(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const folio = billingService.applyDiscount(req.params.id, req.body, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: folio, message: 'Discount applied to folio balance.' });
    } catch (err) {
      next(err);
    }
  }

  processRefund(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const result = billingService.processRefund(req.params.paymentId, req.body, req.user, { ipAddress, userAgent });
      res.json({ success: true, data: result, message: 'Refund processed successfully.' });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new BillingController();
