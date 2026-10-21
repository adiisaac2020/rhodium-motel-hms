const reportsService = require('./reports.service');

class ReportsController {
  getDailyReport(req, res, next) {
    try {
      const { date } = req.query;
      const data = reportsService.getFrontOfficeDailyReport(date);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  getManagementKPI(req, res, next) {
    try {
      const data = reportsService.getManagementKPIReport();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReportsController();
