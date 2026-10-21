const accountingService = require('./accounting.service');

class AccountingController {
  getSummary(req, res, next) {
    try {
      const { from_date, to_date } = req.query;
      const data = accountingService.getFinancialSummary({ fromDate: from_date, toDate: to_date });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  getExpenses(req, res, next) {
    try {
      const { category, from_date, to_date } = req.query;
      const expenses = accountingService.getAllExpenses({ category, fromDate: from_date, toDate: to_date });
      res.json({ success: true, data: expenses });
    } catch (err) {
      next(err);
    }
  }

  createExpense(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const expense = accountingService.createExpense(req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({ success: true, data: expense, message: 'Expense recorded successfully.' });
    } catch (err) {
      next(err);
    }
  }

  getReconciliations(req, res, next) {
    try {
      const list = accountingService.getReconciliations();
      res.json({ success: true, data: list });
    } catch (err) {
      next(err);
    }
  }

  submitReconciliation(req, res, next) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];
      const recon = accountingService.submitDailyReconciliation(req.body, req.user, { ipAddress, userAgent });
      res.status(201).json({
        success: true,
        data: recon,
        message: `Daily reconciliation recorded with status: ${recon.status}.`
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AccountingController();
