const invoicesService = require('./invoices.service');

class InvoicesController {
  getAllInvoices(req, res, next) {
    try {
      const invoices = invoicesService.getAllInvoices();
      res.json({ success: true, data: invoices });
    } catch (err) {
      next(err);
    }
  }

  getInvoiceById(req, res, next) {
    try {
      const data = invoicesService.getInvoiceById(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  getReceipt(req, res, next) {
    try {
      const data = invoicesService.getReceiptByPaymentId(req.params.paymentId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new InvoicesController();
