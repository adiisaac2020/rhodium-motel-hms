/**
 * Hotel Operational & Financial Performance Reports Component
 */

const reportsComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading operational reports...</div>';

    try {
      const [kpiRes, dailyRes] = await Promise.all([
        api.get('/reports/kpi'),
        api.get('/reports/daily')
      ]);

      const kpi = kpiRes.data.kpi;
      const roomPerf = kpiRes.data.room_performance;
      const daily = dailyRes.data;

      const html = `
        <div class="view-header">
          <div>
            <h2>Operational & Financial Performance Reports</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Management KPIs, occupancy metrics, and room revenue generation</p>
          </div>
          <div class="view-actions">
            <button class="btn btn-secondary" id="btn-export-csv">📥 Export Room Performance CSV</button>
            <button class="btn btn-primary" onclick="window.print()">🖨️ Print Report</button>
          </div>
        </div>

        <!-- Key Management Metrics -->
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-header"><span class="stat-title">Occupancy Rate</span><span>📊</span></div>
            <div class="stat-value" style="color: var(--accent);">${kpi.occupancy_rate_percent}%</div>
            <div class="stat-subtext">${kpi.occupied_rooms} of ${kpi.total_rooms} rooms</div>
          </div>

          <div class="stat-card">
            <div class="stat-header"><span class="stat-title">Average Daily Rate (ADR)</span><span>📈</span></div>
            <div class="stat-value" style="color: #1e3a8a;">${state.formatMoney(kpi.average_daily_rate)}</div>
            <div class="stat-subtext">Per occupied room</div>
          </div>

          <div class="stat-card">
            <div class="stat-header"><span class="stat-title">RevPAR</span><span>🎯</span></div>
            <div class="stat-value" style="color: var(--success);">${state.formatMoney(kpi.rev_par)}</div>
            <div class="stat-subtext">Revenue per available room</div>
          </div>

          <div class="stat-card">
            <div class="stat-header"><span class="stat-title">Unsettled Folio Balances</span><span>⚠️</span></div>
            <div class="stat-value" style="color: var(--danger);">${state.formatMoney(kpi.total_outstanding_balances)}</div>
            <div class="stat-subtext">Total receivables outstanding</div>
          </div>
        </div>

        <!-- Room Performance Table -->
        <div class="table-card">
          <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-color);">
            <strong style="font-size: 15px;">Individual Room Performance & Yield Analysis (18 Rooms)</strong>
          </div>
          <div class="table-responsive">
            <table id="room-perf-table">
              <thead>
                <tr>
                  <th>Room #</th>
                  <th>Floor</th>
                  <th>Current Rate</th>
                  <th>Operational Status</th>
                  <th>Completed Stays</th>
                  <th>Total Revenue Generated</th>
                </tr>
              </thead>
              <tbody>
                ${roomPerf.map(r => `
                  <tr>
                    <td><strong>Room #${r.room_number}</strong></td>
                    <td>Floor ${r.floor}</td>
                    <td>${state.formatMoney(r.current_price)}</td>
                    <td><span class="room-status-badge badge-${r.status.replace(/\s+/g, '')}">${r.status}</span></td>
                    <td>${r.total_stays}</td>
                    <td><strong style="color: #1e3a8a;">${state.formatMoney(r.total_revenue_generated)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.innerHTML = html;

      const exportBtn = container.querySelector('#btn-export-csv');
      if (exportBtn) {
        exportBtn.addEventListener('click', () => {
          let csv = 'Room,Floor,Current Price,Status,Total Stays,Total Revenue\n';
          roomPerf.forEach(r => {
            csv += `"${r.room_number}",${r.floor},${r.current_price},"${r.status}",${r.total_stays},${r.total_revenue_generated}\n`;
          });

          const blob = new Blob([csv], { type: 'text/csv' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `room_performance_${new Date().toISOString().split('T')[0]}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        });
      }
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${err.message}</div>`;
    }
  }
};
