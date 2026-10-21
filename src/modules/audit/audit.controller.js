const auditService = require('./audit.service');

class AuditController {
  getLogs(req, res, next) {
    try {
      const { entity, userId, action, limit, offset } = req.query;
      const result = auditService.getLogs({
        entity,
        userId,
        action,
        limit: limit ? parseInt(limit, 10) : 100,
        offset: offset ? parseInt(offset, 10) : 0
      });

      res.json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AuditController();
