const db = require('../../database/db');

class AuditService {
  log({
    userId = null,
    userName = 'System',
    action,
    entity,
    entityId = null,
    oldValue = null,
    newValue = null,
    ipAddress = '127.0.0.1',
    userAgent = 'Web Client'
  }) {
    const entry = {
      user_id: userId,
      user_name: userName,
      action,
      entity,
      entity_id: entityId ? String(entityId) : null,
      old_value: typeof oldValue === 'object' && oldValue !== null ? JSON.stringify(oldValue) : oldValue,
      new_value: typeof newValue === 'object' && newValue !== null ? JSON.stringify(newValue) : newValue,
      ip_address: ipAddress,
      user_agent: userAgent
    };

    return db.insert('audit_logs', entry);
  }

  getLogs({ entity = null, userId = null, action = null, limit = 100, offset = 0 } = {}) {
    let logs = db.find('audit_logs', log => {
      if (entity && log.entity !== entity) return false;
      if (userId && log.user_id !== userId) return false;
      if (action && !log.action.toLowerCase().includes(action.toLowerCase())) return false;
      return true;
    });

    // Sort newest first
    logs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const total = logs.length;
    const paginated = logs.slice(offset, offset + limit);

    return { total, limit, offset, logs: paginated };
  }
}

module.exports = new AuditService();
