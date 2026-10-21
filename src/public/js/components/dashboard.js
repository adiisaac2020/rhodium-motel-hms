/**
 * Dynamic Role-Specific Dashboard Component
 */

const dashboardComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading operational dashboard...</div>';

    try {
      const [kpiRes, dailyRes, accountingRes, dueRes] = await Promise.all([
        api.get('/reports/kpi'),
        api.get('/reports/daily'),
        state.hasPermission('accounting:view') ? api.get('/accounting/summary') : Promise.resolve({ data: null }),
        api.get('/notifications/due-checkouts').catch(() => ({ data: { data: [] } }))
      ]);

      const kpi = kpiRes.data.kpi;
      const daily = dailyRes.data;
      const acc = accountingRes.data;
      const dueCheckouts = dueRes.data?.data || [];
      const dueCount = dueCheckouts.filter(d => d.is_due_today || d.is_overdue).length;

      const role = state.currentRole;
      let roleHtml = '';

      if (role === 'receptionist') {
        roleHtml = this.renderReceptionistDashboard(kpi, daily, dueCheckouts, dueCount);
      } else if (role === 'accountant') {
        roleHtml = this.renderAccountantDashboard(kpi, daily, acc);
      } else if (role === 'manager') {
        roleHtml = this.renderManagerDashboard(kpi, daily, acc, dueCheckouts, dueCount);
      } else {
        roleHtml = this.renderAdminDashboard(kpi, daily, acc, dueCheckouts, dueCount);
      }

      container.innerHTML = roleHtml;
      this.attachEvents(container);
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Failed to load dashboard: ${err.message}</div>`;
    }
  },

  renderReceptionistDashboard(kpi, daily, dueCheckouts = [], dueCount = 0) {
    const dueRooms = dueCheckouts.filter(d => d.is_due_today || d.is_overdue).map(d => `Room ${d.room.room_number} (${d.guest.full_name})`).join(', ');

    return `
      <div class="view-header">
        <div>
          <h2>Front Desk Operational Overview</h2>
          <p style="color: var(--text-secondary); font-size: 13px;">Live status for today (${daily.date}) • Rhodium Motel Kasangati</p>
        </div>
        <div class="view-actions">
          <button class="btn btn-primary" id="dash-btn-walkin">+ Walk-In Check-In</button>
          <button class="btn btn-secondary" id="dash-btn-res">+ New Reservation</button>
        </div>
      </div>

      ${dueCount > 0 ? `
      <!-- Proactive Due Checkout Alert Banner -->
      <div class="checkout-alert-banner">
        <div class="checkout-alert-content">
          <div class="checkout-alert-icon">🔔</div>
          <div>
            <div class="checkout-alert-title">
              Guest Departure Alert
              <span class="checkout-alert-badge">${dueCount} Due Checkout</span>
            </div>
            <div class="checkout-alert-subtitle">
              Guests scheduled to depart today by 11:00 AM: <strong>${dueRooms || 'Check room matrix'}</strong>
            </div>
          </div>
        </div>
        <div class="checkout-alert-actions">
          <button class="btn btn-alert-sms" id="btn-alert-all-due">
            📲 Broadcast SMS & Email Alert to All Due Guests
          </button>
        </div>
      </div>
      ` : ''}

      <!-- Quick Operational Metrics -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Available Rooms</span>
            <span class="stat-icon">🟢</span>
          </div>
          <div class="stat-value" style="color: var(--success);">${kpi.available_rooms} / ${kpi.total_rooms}</div>
          <div class="stat-subtext">Ready for immediate guest check-in</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Arrivals Today</span>
            <span class="stat-icon">🛬</span>
          </div>
          <div class="stat-value" style="color: var(--accent);">${daily.arrivals_today.count}</div>
          <div class="stat-subtext">Confirmed reservations arriving today</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Departures Today</span>
            <span class="stat-icon">🛫</span>
          </div>
          <div class="stat-value" style="color: var(--warning);">${daily.departures_today.count}</div>
          <div class="stat-subtext">Guests scheduled to check out</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Rooms Needing Cleaning</span>
            <span class="stat-icon">🧹</span>
          </div>
          <div class="stat-value" style="color: var(--danger);">${kpi.dirty_rooms}</div>
          <div class="stat-subtext">Dirty or currently being cleaned</div>
        </div>
      </div>

      <!-- Tables for In-House & Arrivals -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
        <div class="table-card">
          <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between;">
            <strong style="font-size: 14px;">Today's Expected Arrivals (${daily.arrivals_today.count})</strong>
          </div>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Guest</th>
                  <th>Room</th>
                  <th>Rate</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${daily.arrivals_today.items.length === 0 ? '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No more arrivals scheduled for today.</td></tr>' : ''}
                ${daily.arrivals_today.items.map(a => `
                  <tr>
                    <td><strong>${a.reservation_code}</strong></td>
                    <td>${a.guest_name}</td>
                    <td>Room ${a.room_number}</td>
                    <td>${state.formatMoney(a.agreed_rate)}</td>
                    <td>
                      ${a.status === 'Confirmed' ? `<button class="btn btn-primary btn-sm btn-quick-checkin" data-code="${a.reservation_code}">Check In</button>` : `<span class="badge badge-Occupied">${a.status}</span>`}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="table-card">
          <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-color);">
            <strong style="font-size: 14px;">In-House Guests (${daily.in_house_guests.count})</strong>
          </div>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Guest</th>
                  <th>Check-out</th>
                  <th>Folio Balance</th>
                  <th>Alert</th>
                </tr>
              </thead>
              <tbody>
                ${daily.in_house_guests.items.length === 0 ? '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No guests currently in-house.</td></tr>' : ''}
                ${daily.in_house_guests.items.map(g => `
                  <tr>
                    <td><strong>Room ${g.room_number}</strong></td>
                    <td>${g.guest_name}</td>
                    <td>${g.expected_check_out.split('T')[0]}</td>
                    <td style="font-weight: 700; color: ${g.folio_balance > 0 ? 'var(--danger)' : 'var(--success)'};">
                      ${state.formatMoney(g.folio_balance)}
                    </td>
                    <td>
                      <button class="btn btn-alert-sms btn-sm btn-single-checkout-alert" data-stay-id="${g.stay_id}" data-guest-name="${g.guest_name}">
                        🔔 Alert SMS
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  renderAccountantDashboard(kpi, daily, acc) {
    const rev = acc?.revenue || {};
    const payments = acc?.payments || { breakdown_by_method: {} };

    return `
      <div class="view-header">
        <div>
          <h2>Financial Operations & Cashier Dashboard</h2>
          <p style="color: var(--text-secondary); font-size: 13px;">Real-time revenue, collections, and financial accountability</p>
        </div>
        <div class="view-actions">
          <button class="btn btn-primary" id="dash-btn-expense">+ Record Expense</button>
          <button class="btn btn-secondary" id="dash-btn-recon">⚖️ Shift Reconciliation</button>
        </div>
      </div>

      <!-- Financial KPI Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Net Room Revenue</span>
            <span class="stat-icon">💰</span>
          </div>
          <div class="stat-value" style="color: #1e3a8a;">${state.formatMoney(rev.room_revenue || 0)}</div>
          <div class="stat-subtext">Accommodation charges to date</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">F&B & Services</span>
            <span class="stat-icon">🍽️</span>
          </div>
          <div class="stat-value" style="color: var(--accent);">${state.formatMoney((rev.restaurant_revenue || 0) + (rev.laundry_revenue || 0))}</div>
          <div class="stat-subtext">Restaurant & Laundry services</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Total Payments Collected</span>
            <span class="stat-icon">📥</span>
          </div>
          <div class="stat-value" style="color: var(--success);">${state.formatMoney(payments.total_collected || 0)}</div>
          <div class="stat-subtext">Cash, Mobile Money & Cards</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Outstanding Guest Balances</span>
            <span class="stat-icon">⚠️</span>
          </div>
          <div class="stat-value" style="color: var(--danger);">${state.formatMoney(kpi.total_outstanding_balances || 0)}</div>
          <div class="stat-subtext">Unsettled folio receivables</div>
        </div>
      </div>

      <!-- Payment Collections by Channel -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
        <div class="table-card">
          <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-color);">
            <strong style="font-size: 14px;">Collections Breakdown by Payment Channel</strong>
          </div>
          <div style="padding: 16px;">
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>💵 Cash Collections:</span>
              <strong>${state.formatMoney(payments.breakdown_by_method['Cash'] || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>📱 Mobile Money (MTN / Airtel):</span>
              <strong>${state.formatMoney(payments.breakdown_by_method['Mobile Money'] || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>💳 POS / Credit Card:</span>
              <strong>${state.formatMoney(payments.breakdown_by_method['Card/POS'] || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>🏦 Bank Transfers:</span>
              <strong>${state.formatMoney(payments.breakdown_by_method['Bank Transfer'] || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 12px 0 4px 0; font-size: 15px; font-weight: 700;">
              <span>Total Collections:</span>
              <span style="color: var(--success);">${state.formatMoney(payments.total_collected || 0)}</span>
            </div>
          </div>
        </div>

        <div class="table-card">
          <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-color);">
            <strong style="font-size: 14px;">Operational Expenses & Net Position</strong>
          </div>
          <div style="padding: 16px;">
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>Gross Operating Revenue:</span>
              <strong>${state.formatMoney(rev.total_gross_revenue || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>Authorized Discounts Granted:</span>
              <strong style="color: var(--danger);">- ${state.formatMoney(rev.discounts_given || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
              <span>Total Hotel Expenses:</span>
              <strong style="color: var(--danger);">- ${state.formatMoney(acc?.expenses?.total_expenses || 0)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 12px 0 4px 0; font-size: 16px; font-weight: 800;">
              <span>Net Operating Profit:</span>
              <span style="color: ${acc?.net_operating_profit >= 0 ? 'var(--success)' : 'var(--danger)'};">
                ${state.formatMoney(acc?.net_operating_profit || 0)}
              </span>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  renderManagerDashboard(kpi, daily, acc) {
    return `
      <div class="view-header">
        <div>
          <h2>Operations & Management Executive Dashboard</h2>
          <p style="color: var(--text-secondary); font-size: 13px;">Hotel key performance indicators & revenue metrics</p>
        </div>
        <div class="view-actions">
          <button class="btn btn-secondary" onclick="router.navigate('reports')">📊 View Detailed Reports</button>
        </div>
      </div>

      <!-- Management Hospitality KPIs -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Occupancy Rate</span>
            <span class="stat-icon">📊</span>
          </div>
          <div class="stat-value" style="color: var(--accent);">${kpi.occupancy_rate_percent}%</div>
          <div class="stat-subtext">${kpi.occupied_rooms} of ${kpi.total_rooms} rooms currently occupied</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Average Daily Rate (ADR)</span>
            <span class="stat-icon">📈</span>
          </div>
          <div class="stat-value" style="color: #1e3a8a;">${state.formatMoney(kpi.average_daily_rate)}</div>
          <div class="stat-subtext">Average realized price per occupied room</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">RevPAR</span>
            <span class="stat-icon">🎯</span>
          </div>
          <div class="stat-value" style="color: var(--success);">${state.formatMoney(kpi.rev_par)}</div>
          <div class="stat-subtext">Revenue per available room</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Today's Collections</span>
            <span class="stat-icon">💵</span>
          </div>
          <div class="stat-value" style="color: #047857;">${state.formatMoney(kpi.today_payments_received)}</div>
          <div class="stat-subtext">Cashier revenue posted today</div>
        </div>
      </div>

      <!-- Quick Room Rack Preview -->
      <div style="margin-top: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 15px;">Live Room Status Overview (18 Rooms)</h3>
          <button class="btn btn-secondary btn-sm" onclick="router.navigate('room-rack')">Open Full Room Rack →</button>
        </div>
        <div id="manager-quick-rack"></div>
      </div>
    `;
  },

  renderAdminDashboard(kpi, daily, acc) {
    return `
      <div class="view-header">
        <div>
          <h2>System Administration & Security Control</h2>
          <p style="color: var(--text-secondary); font-size: 13px;">Full operational control, RBAC security, and audit observability</p>
        </div>
        <div class="view-actions">
          <button class="btn btn-primary" onclick="router.navigate('users')">👤 Manage Users & Access</button>
          <button class="btn btn-secondary" onclick="router.navigate('settings')">⚙️ System Settings</button>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Total Rooms Configured</span>
            <span class="stat-icon">🏢</span>
          </div>
          <div class="stat-value">${kpi.total_rooms}</div>
          <div class="stat-subtext">Expandable beyond 18 rooms</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">System Role Profiles</span>
            <span class="stat-icon">🛡️</span>
          </div>
          <div class="stat-value">4 Roles</div>
          <div class="stat-subtext">Admin, Manager, Accountant, Receptionist</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">System Health & WAL DB</span>
            <span class="stat-icon">✅</span>
          </div>
          <div class="stat-value" style="color: var(--success); font-size: 20px;">Operational</div>
          <div class="stat-subtext">ACID transactions & immutable audit</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Audit Trail Entries</span>
            <span class="stat-icon">🔒</span>
          </div>
          <div class="stat-value" style="color: var(--accent);">Live</div>
          <div class="stat-subtext"><a href="#" onclick="router.navigate('audit'); return false;" style="color: var(--accent);">Inspect Audit Log →</a></div>
        </div>
      </div>

      <div style="margin-top: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 15px;">Live 18-Room Operations Grid</h3>
          <button class="btn btn-secondary btn-sm" onclick="router.navigate('room-rack')">Open Room Rack →</button>
        </div>
        <div id="admin-quick-rack"></div>
      </div>
    `;
  },

  attachEvents(container) {
    const walkinBtn = container.querySelector('#dash-btn-walkin');
    if (walkinBtn) walkinBtn.addEventListener('click', () => openWalkInModal());

    const resBtn = container.querySelector('#dash-btn-res');
    if (resBtn) resBtn.addEventListener('click', () => openReservationModal());

    const expBtn = container.querySelector('#dash-btn-expense');
    if (expBtn) expBtn.addEventListener('click', () => openExpenseModal());

    const reconBtn = container.querySelector('#dash-btn-recon');
    if (reconBtn) reconBtn.addEventListener('click', () => openReconciliationModal());

    // Check-in shortcuts from arrivals table
    container.querySelectorAll('.btn-quick-checkin').forEach(btn => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.code;
        const res = await api.get('/reservations', { search: code });
        if (res.data && res.data.length > 0) {
          openCheckInModal(res.data[0]);
        }
      });
    });

    // Render quick room rack if container exists
    const quickRackContainer = container.querySelector('#manager-quick-rack') || container.querySelector('#admin-quick-rack');
    if (quickRackContainer) {
      roomRackComponent.render(quickRackContainer, true);
    }

    // Checkout Alert button handlers
    container.querySelectorAll('.btn-single-checkout-alert').forEach(btn => {
      btn.addEventListener('click', async () => {
        const stayId = btn.dataset.stayId;
        const guestName = btn.dataset.guestName;
        if (!stayId) return;
        btn.disabled = true;
        btn.innerHTML = '⏳ Sending...';
        try {
          const res = await api.post('/notifications/checkout-alert', { stay_id: stayId });
          showToast(`Checkout reminder SMS & Email sent to ${guestName}!`, 'success');
          btn.innerHTML = '✓ Alert Sent';
          btn.style.background = 'var(--success)';
          btn.style.color = '#fff';
        } catch (e) {
          showToast(`Alert dispatch failed: ${e.message}`, 'error');
          btn.disabled = false;
          btn.innerHTML = '🔔 Alert SMS';
        }
      });
    });

    const alertAllBtn = container.querySelector('#btn-alert-all-due');
    if (alertAllBtn) {
      alertAllBtn.addEventListener('click', async () => {
        alertAllBtn.disabled = true;
        alertAllBtn.innerHTML = '⏳ Broadcasting Alerts...';
        try {
          const res = await api.post('/notifications/checkout-alert-all', {});
          const sentCount = res.data?.alerts_sent || 0;
          showToast(`Dispatched departure reminder SMS & Email to ${sentCount} guest(s)!`, 'success');
          alertAllBtn.innerHTML = `✓ Dispatched to ${sentCount} Guests`;
          alertAllBtn.style.background = 'var(--success)';
        } catch (e) {
          showToast(`Broadcast failed: ${e.message}`, 'error');
          alertAllBtn.disabled = false;
          alertAllBtn.innerHTML = '📲 Broadcast SMS & Email Alert to All Due Guests';
        }
      });
    }
  }
};
