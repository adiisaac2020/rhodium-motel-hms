/**
 * Audit Trail & Immutable Operational Logs Component
 */

const auditLogsComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading audit logs...</div>';

    try {
      const res = await api.get('/audit', { limit: 100 });
      const logs = res.data.logs || [];

      const html = `
        <div class="view-header">
          <div>
            <h2>System Audit Trail & Security Ledger</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Immutable log of all operational, financial, and configuration events</p>
          </div>
        </div>

        <div style="margin-bottom: 20px;">
          <input type="text" id="audit-filter-input" class="form-control" placeholder="Filter by action, entity, user, or IP address..." style="max-width: 400px;">
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table id="audit-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Entity ID</th>
                  <th>Change Details</th>
                  <th>IP Address</th>
                </tr>
              </thead>
              <tbody>
                ${logs.length === 0 ? '<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No audit events recorded.</td></tr>' : ''}
                ${logs.map(log => {
                  const formatDetails = () => {
                    let text = '';
                    if (log.old_value) text += `<div style="color: var(--danger); font-size: 11.5px;">Old: ${log.old_value}</div>`;
                    if (log.new_value) text += `<div style="color: var(--success); font-size: 11.5px;">New: ${log.new_value}</div>`;
                    return text || '—';
                  };

                  return `
                    <tr>
                      <td style="font-size: 12px; white-space: nowrap;">${new Date(log.created_at).toLocaleString()}</td>
                      <td><strong>${log.user_name || 'System'}</strong></td>
                      <td><span class="room-status-badge badge-Cleaning">${log.action}</span></td>
                      <td>${log.entity}</td>
                      <td style="font-size: 12px; color: var(--text-muted);">${log.entity_id || '—'}</td>
                      <td>${formatDetails()}</td>
                      <td style="font-size: 12px;">${log.ip_address}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.innerHTML = html;

      const input = container.querySelector('#audit-filter-input');
      const rows = container.querySelectorAll('#audit-table tbody tr');
      if (input) {
        input.addEventListener('input', () => {
          const q = input.value.toLowerCase();
          rows.forEach(r => {
            r.style.display = !q || r.textContent.toLowerCase().includes(q) ? '' : 'none';
          });
        });
      }
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${err.message}</div>`;
    }
  }
};
