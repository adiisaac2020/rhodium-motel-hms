/**
 * Main Application Router & Modal Orchestrator
 */

const router = {
  routes: {
    dashboard: dashboardComponent,
    'room-rack': roomRackComponent,
    reservations: reservationsComponent,
    guests: guestsComponent,
    rooms: roomsViewComponent,
    housekeeping: housekeepingComponent,
    folios: foliosComponent,
    accounting: accountingComponent,
    reports: reportsComponent,
    audit: auditLogsComponent,
    settings: settingsComponent
  },

  async navigate(route) {
    state.currentRoute = route;
    navbarComponent.render();

    const titleEl = document.getElementById('page-title');
    const container = document.getElementById('main-content');
    if (!container) return;

    // Route title mapping
    const titles = {
      dashboard: 'Dashboard',
      'room-rack': 'Room Matrix (18 Rooms)',
      reservations: 'Guest Reservations',
      guests: 'Guest Directory',
      stays: 'Active In-House Stays',
      rooms: 'Rooms & Pricing',
      housekeeping: 'Housekeeping Board',
      folios: 'Guest Folios & Billing',
      invoices: 'Invoices & Receipts',
      accounting: 'Revenue & Operating Expenses',
      reconciliation: 'Daily Shift Cashier Reconciliation',
      reports: 'Operational & Financial Reports',
      audit: 'System Audit Trail',
      users: 'User Account Management',
      settings: 'Hotel System Settings'
    };

    if (titleEl) titleEl.textContent = titles[route] || 'Operations';

    if (this.routes[route]) {
      await this.routes[route].render(container);
    } else if (route === 'stays') {
      await this.renderStaysView(container);
    } else if (route === 'invoices') {
      await this.renderInvoicesView(container);
    } else if (route === 'reconciliation') {
      await this.renderReconciliationView(container);
    } else if (route === 'users') {
      await this.renderUsersView(container);
    } else {
      await dashboardComponent.render(container);
    }
  },

  async renderStaysView(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading active stays...</div>';
    try {
      const res = await api.get('/frontoffice/stays');
      const stays = res.data;

      container.innerHTML = `
        <div class="view-header">
          <div>
            <h2>Active In-House Guest Stays</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage currently occupied rooms and departure processing</p>
          </div>
          <button class="btn btn-primary" onclick="openWalkInModal()">+ Walk-In Check-In</button>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Stay Code</th>
                  <th>Room</th>
                  <th>Guest Name</th>
                  <th>Phone</th>
                  <th>Check-In</th>
                  <th>Expected Check-Out</th>
                  <th>Folio Balance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${stays.length === 0 ? '<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No active guests currently in the hotel.</td></tr>' : ''}
                ${stays.map(s => `
                  <tr>
                    <td><strong>${s.stay_code}</strong></td>
                    <td><strong>Room #${s.room?.room_number}</strong></td>
                    <td>${s.guest?.full_name}</td>
                    <td>${s.guest?.phone}</td>
                    <td>${new Date(s.check_in_time).toLocaleString()}</td>
                    <td>${new Date(s.expected_check_out_time).toLocaleDateString()}</td>
                    <td style="font-weight: 700; color: ${s.folio?.balance > 0 ? 'var(--danger)' : 'var(--success)'};">
                      ${state.formatMoney(s.folio?.balance || 0)}
                    </td>
                    <td>
                      <div style="display: flex; gap: 6px;">
                        <button class="btn btn-secondary btn-sm" onclick="openFolioModal('${s.folio?.id}')">Folio</button>
                        <button class="btn btn-alert-sms btn-sm" onclick="sendGuestCheckoutAlert('${s.id}', '${s.guest?.full_name}')" title="Send Checkout Reminder SMS & Email">🔔 Alert</button>
                        <button class="btn btn-danger btn-sm" onclick="openCheckOutModal('${s.id}')">Check Out</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${e.message}</div>`;
    }
  },

  async renderInvoicesView(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading invoices & receipts...</div>';
    try {
      const res = await api.get('/invoices');
      const invoices = res.data;

      container.innerHTML = `
        <div class="view-header">
          <div>
            <h2>Official Invoices & Tax Documents</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">View and print official hotel invoices and cashier receipts</p>
          </div>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Date</th>
                  <th>Guest Name</th>
                  <th>Room</th>
                  <th>Total Amount</th>
                  <th>Paid Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${invoices.length === 0 ? '<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No finalized invoices yet. Complete check-out to generate an invoice.</td></tr>' : ''}
                ${invoices.map(inv => `
                  <tr>
                    <td><strong>${inv.invoice_number}</strong></td>
                    <td>${inv.issue_date}</td>
                    <td>${inv.guest_name}</td>
                    <td>Room ${inv.room_number}</td>
                    <td><strong>${state.formatMoney(inv.total)}</strong></td>
                    <td style="color: var(--success);">${state.formatMoney(inv.paid_amount)}</td>
                    <td><span class="room-status-badge badge-Available">${inv.status}</span></td>
                    <td>
                      <button class="btn btn-primary btn-sm" onclick="openInvoiceModal('${inv.id}')">View / Print Invoice</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${e.message}</div>`;
    }
  },

  async renderReconciliationView(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading shift reconciliation records...</div>';
    try {
      const res = await api.get('/accounting/reconciliations');
      const list = res.data;

      container.innerHTML = `
        <div class="view-header">
          <div>
            <h2>Daily Shift Cashier Reconciliation Ledger</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Shift balancing, cash on hand verification, and variance reporting</p>
          </div>
          <button class="btn btn-primary" onclick="openReconciliationModal()">+ Perform Shift Reconciliation</button>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Cashier</th>
                  <th>Shift</th>
                  <th>Opening Cash</th>
                  <th>Cash Collected</th>
                  <th>Mobile Money</th>
                  <th>Expenses Paid</th>
                  <th>Expected Cash</th>
                  <th>Counted Cash</th>
                  <th>Variance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${list.length === 0 ? '<tr><td colspan="11" style="text-align: center; color: var(--text-muted);">No shift reconciliations recorded yet.</td></tr>' : ''}
                ${list.map(r => `
                  <tr>
                    <td>${r.reconciliation_date}</td>
                    <td>${r.cashier_name}</td>
                    <td>${r.shift}</td>
                    <td>${state.formatMoney(r.opening_cash)}</td>
                    <td>${state.formatMoney(r.cash_collected)}</td>
                    <td>${state.formatMoney(r.mobile_money_collected)}</td>
                    <td style="color: var(--danger);">${state.formatMoney(r.expenses_paid)}</td>
                    <td><strong>${state.formatMoney(r.expected_cash_on_hand)}</strong></td>
                    <td><strong>${state.formatMoney(r.actual_cash_counted)}</strong></td>
                    <td style="font-weight: 700; color: ${Math.abs(r.cash_variance) < 0.01 ? 'var(--success)' : 'var(--danger)'};">
                      ${state.formatMoney(r.cash_variance)}
                    </td>
                    <td>
                      <span class="room-status-badge ${r.status === 'Balanced' ? 'badge-Available' : 'badge-Maintenance'}">
                        ${r.status}
                      </span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${e.message}</div>`;
    }
  },

  async renderUsersView(container) {
    if (state.currentUser.role !== 'admin') {
      container.innerHTML = `<div class="stat-card" style="color: var(--danger);">Access Denied: Only Administrator can manage user accounts.</div>`;
      return;
    }

    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading staff users...</div>';
    try {
      const res = await api.get('/users');
      const users = res.data;

      container.innerHTML = `
        <div class="view-header">
          <div>
            <h2>Staff User Accounts & Access Control</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage staff authentication, role assignments, and active status</p>
          </div>
          <button class="btn btn-primary" onclick="openNewUserModal()">+ Add New Staff User</button>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${users.map(u => `
                  <tr>
                    <td><strong>${u.name}</strong></td>
                    <td>${u.email}</td>
                    <td><span class="user-role-tag">${u.role.toUpperCase()}</span></td>
                    <td>${u.phone || '—'}</td>
                    <td><span class="room-status-badge ${u.is_active ? 'badge-Available' : 'badge-Maintenance'}">${u.is_active ? 'Active' : 'Disabled'}</span></td>
                    <td style="font-size: 12px; color: var(--text-muted);">${u.last_login ? new Date(u.last_login).toLocaleString() : 'Never'}</td>
                    <td>
                      <button class="btn btn-secondary btn-sm" onclick="openAdminResetUserModal('${u.id}', '${u.name.replace(/'/g, "\\'")}', '${u.email}')">🔑 Reset Password</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${e.message}</div>`;
    }
  }
};

// ----------------------------------------------------------------------------
// MODAL DIALOG CONTROLLERS
// ----------------------------------------------------------------------------

function showModal(contentHtml, sizeClass = '') {
  const container = document.getElementById('modal-container');
  container.innerHTML = `
    <div class="modal-backdrop" id="active-modal-backdrop">
      <div class="modal-content ${sizeClass}">
        ${contentHtml}
      </div>
    </div>
  `;

  // Close modal when clicking outside content
  const backdrop = document.getElementById('active-modal-backdrop');
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  const closeBtn = container.querySelector('.modal-close');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
}

function closeModal() {
  const container = document.getElementById('modal-container');
  if (container) container.innerHTML = '';
}

// 1. Walk-In Guest Check-in Wizard Modal
async function openWalkInModal(preselectedRoomId = null) {
  const [roomsRes, guestsRes] = await Promise.all([
    api.get('/rooms'),
    api.get('/guests')
  ]);

  const availableRooms = roomsRes.data.filter(r => r.status === 'Available' || r.status === 'Inspected');
  const guests = guestsRes.data.guests || [];

  const content = `
    <div class="modal-header">
      <h3>Walk-In Guest Immediate Check-In</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="walkin-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Guest Selection</label>
          <div style="display: flex; gap: 10px; margin-bottom: 8px;">
            <label><input type="radio" name="guest_type" value="existing" checked> Select Registered Guest</label>
            <label><input type="radio" name="guest_type" value="new"> Register New Walk-in Guest</label>
          </div>
          <div id="existing-guest-section">
            <select class="form-control" name="guest_id" id="walkin-guest-id">
              <option value="">-- Choose Existing Guest --</option>
              ${guests.map(g => `<option value="${g.id}">${g.full_name} (${g.phone})</option>`).join('')}
            </select>
          </div>
          <div id="new-guest-section" style="display: none; background: #f8fafc; padding: 12px; border-radius: var(--radius); border: 1px solid var(--border-color); margin-top: 8px;">
            <div class="form-row">
              <div class="form-group">
                <label>Full Name *</label>
                <input type="text" class="form-control" name="new_full_name">
              </div>
              <div class="form-group">
                <label>Phone Number *</label>
                <input type="text" class="form-control" name="new_phone" placeholder="+256...">
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>ID Type / Number</label>
                <input type="text" class="form-control" name="new_id_number" placeholder="National ID or Passport">
              </div>
              <div class="form-group">
                <label>Nationality</label>
                <input type="text" class="form-control" name="new_nationality" value="Ugandan">
              </div>
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Select Room (Available & Inspected) *</label>
            <select class="form-control" name="room_id" id="walkin-room-id" required>
              <option value="">-- Choose Available Room --</option>
              ${availableRooms.map(r => `
                <option value="${r.id}" data-price="${r.current_price}" ${r.id === preselectedRoomId ? 'selected' : ''}>
                  Room #${r.room_number} (Floor ${r.floor}) - ${state.formatMoney(r.current_price)}/night
                </option>
              `).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Occupants (Max 2 Guests) *</label>
            <select class="form-control" name="occupancy_count" required>
              <option value="1" selected>1 Guest (1 Bed)</option>
              <option value="2">2 Guests (1 Bed)</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Stay Duration (Nights) *</label>
            <input type="number" class="form-control" name="nights" id="walkin-nights" value="1" min="1" required>
          </div>
          <div class="form-group">
            <label>Initial Deposit / Payment (${state.hotelSettings.hotel_currency_symbol})</label>
            <input type="number" class="form-control" name="deposit_amount" placeholder="0">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Payment Method</label>
            <select class="form-control" name="payment_method">
              <option value="Cash">Cash</option>
              <option value="Mobile Money">Mobile Money (MTN / Airtel)</option>
              <option value="Card/POS">Credit / Debit Card (POS)</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <div class="form-group">
            <label>Payment Reference Number</label>
            <input type="text" class="form-control" name="payment_ref" placeholder="e.g. MM-89201">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Check In Guest Now</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('walkin-form');
  const existingSection = document.getElementById('existing-guest-section');
  const newSection = document.getElementById('new-guest-section');

  form.querySelectorAll('input[name="guest_type"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.value === 'new') {
        existingSection.style.display = 'none';
        newSection.style.display = 'block';
      } else {
        existingSection.style.display = 'block';
        newSection.style.display = 'none';
      }
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const guestType = form.querySelector('input[name="guest_type"]:checked').value;
    const roomId = form.room_id.value;
    const occupancyCount = form.occupancy_count.value;
    const nights = form.nights.value;
    const depositAmount = form.deposit_amount.value;
    const paymentMethod = form.payment_method.value;
    const paymentRef = form.payment_ref.value;

    let payload = {
      room_id: roomId,
      occupancy_count: parseInt(occupancyCount, 10),
      nights: parseInt(nights, 10),
      deposit_amount: depositAmount ? parseFloat(depositAmount) : 0,
      payment_method: paymentMethod,
      payment_ref: paymentRef
    };

    if (guestType === 'new') {
      const full_name = form.new_full_name.value.trim();
      const phone = form.new_phone.value.trim();
      if (!full_name || !phone) {
        showToast('Please enter full name and phone number for new guest', 'error');
        return;
      }
      payload.new_guest = {
        full_name,
        phone,
        id_number: form.new_id_number.value.trim(),
        nationality: form.new_nationality.value.trim()
      };
    } else {
      const guestId = form.guest_id.value;
      if (!guestId) {
        showToast('Please select a registered guest', 'error');
        return;
      }
      payload.guest_id = guestId;
    }

    try {
      const res = await api.post('/frontoffice/walkin', payload);
      closeModal();
      showToast(res.message, 'success');
      router.navigate('room-rack');
    } catch (err) {
      // Handled
    }
  });
}

// 2. Reservation Modal with Dynamic Availability
async function openReservationModal(preselectedRoomId = null) {
  let guests = [];
  try {
    const guestsRes = await api.get('/guests');
    guests = Array.isArray(guestsRes.data) ? guestsRes.data : (guestsRes.data?.guests || []);
  } catch (e) {
    console.warn('Could not fetch guests list:', e);
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const content = `
    <div class="modal-header">
      <div>
        <h3>Create New Reservation</h3>
        <p style="font-size: 12px; color: var(--text-muted);">Lock in confirmed room dates and dispatch guest confirmation</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <form id="res-form">
      <div class="modal-body">
        <!-- Guest Selection Mode Toggle -->
        <div class="form-group" style="background: #f1f5f9; padding: 12px 14px; border-radius: var(--radius); border: 1px solid var(--border-color);">
          <label style="font-weight: 700; margin-bottom: 8px; display: block; font-size: 13px;">Guest Information *</label>
          <div style="display: flex; gap: 20px;">
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 13.5px; font-weight: 500;">
              <input type="radio" name="res_guest_mode" value="existing" checked> Existing Registered Guest
            </label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 13.5px; font-weight: 500;">
              <input type="radio" name="res_guest_mode" value="new"> ➕ Register New Guest
            </label>
          </div>
        </div>

        <!-- Section A: Existing Guest Select -->
        <div id="res-existing-guest-section" class="form-group">
          <label>Select Guest from Directory *</label>
          <select class="form-control" name="guest_id" id="res-guest-select">
            <option value="">-- Choose Registered Guest --</option>
            ${guests.map(g => `<option value="${g.id}">${g.full_name} (${g.phone || 'No phone'} • ${g.email || 'No email'})</option>`).join('')}
          </select>
          <small style="color: var(--text-muted); font-size: 11px;">If the guest is not in this list, choose '➕ Register New Guest' above.</small>
        </div>

        <!-- Section B: Quick New Guest Registration -->
        <div id="res-new-guest-section" style="display: none; background: #eff6ff; border: 1px solid #bfdbfe; padding: 16px; border-radius: var(--radius); margin-bottom: 16px;">
          <div style="font-weight: 700; font-size: 13.5px; margin-bottom: 12px; color: #1e3a8a;">
            📝 New Guest Profile (Saved Automatically to Hotel Directory)
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Guest Full Name *</label>
              <input type="text" class="form-control" name="new_full_name" placeholder="e.g. Grace Namubiru">
            </div>
            <div class="form-group">
              <label>Phone Number * (for Instant SMS Alert)</label>
              <input type="tel" class="form-control" name="new_phone" placeholder="e.g. +256 772 889900">
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Email Address (for Email Confirmation)</label>
              <input type="email" class="form-control" name="new_email" placeholder="e.g. grace@example.com">
            </div>
            <div class="form-group">
              <label>National ID / Passport Number</label>
              <input type="text" class="form-control" name="new_id_number" placeholder="e.g. CM89012345">
            </div>
          </div>
        </div>

        <!-- Dates Selection -->
        <div class="form-row">
          <div class="form-group">
            <label>Check-In Date *</label>
            <input type="date" class="form-control" name="check_in_date" id="res-checkin-date" value="${todayStr}" required>
          </div>
          <div class="form-group">
            <label>Check-Out Date *</label>
            <input type="date" class="form-control" name="check_out_date" id="res-checkout-date" value="${tomorrowStr}" required>
          </div>
        </div>

        <!-- Room & Occupancy Selection -->
        <div class="form-row">
          <div class="form-group">
            <label>Assigned Room (R01 to R18) *</label>
            <select class="form-control" name="room_id" id="res-room-select" required>
              <option value="">-- Checking Available Rooms... --</option>
            </select>
            <small style="color: var(--text-muted); font-size: 11px;">Conflict-free: dynamically filtered against existing bookings</small>
          </div>
          <div class="form-group">
            <label>Occupants (1 Bed • Max 2 Guests) *</label>
            <select class="form-control" name="occupancy_count" required>
              <option value="1" selected>1 Guest (1 Bed)</option>
              <option value="2">2 Guests (1 Bed)</option>
            </select>
          </div>
        </div>

        <!-- Rate & Deposit -->
        <div class="form-row">
          <div class="form-group">
            <label>Agreed Room Rate (Locked) *</label>
            <input type="text" class="form-control" id="res-locked-rate" readonly style="background: #f1f5f9; font-weight: 800; color: #1e3a8a;">
          </div>
          <div class="form-group">
            <label>Initial Deposit (${state.hotelSettings.hotel_currency_symbol})</label>
            <input type="number" class="form-control" name="deposit_amount" placeholder="0" min="0">
          </div>
        </div>

        <div class="form-group">
          <label>Special Requests / Booking Notes</label>
          <textarea class="form-control" name="notes" placeholder="e.g. Late arrival, airport taxi pickup, quiet corner preference..."></textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary btn-lg" id="btn-submit-res">Confirm & Lock Reservation</button>
      </div>
    </form>
  `;

  showModal(content, 'modal-lg');

  const form = document.getElementById('res-form');
  const existingSection = document.getElementById('res-existing-guest-section');
  const newSection = document.getElementById('res-new-guest-section');
  const existingGuestSelect = document.getElementById('res-guest-select');
  const checkInInput = document.getElementById('res-checkin-date');
  const checkOutInput = document.getElementById('res-checkout-date');
  const roomSelect = document.getElementById('res-room-select');
  const lockedRateInput = document.getElementById('res-locked-rate');

  // Toggle Existing vs New Guest
  form.querySelectorAll('input[name="res_guest_mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.value === 'new') {
        existingSection.style.display = 'none';
        newSection.style.display = 'block';
        if (existingGuestSelect) existingGuestSelect.required = false;
      } else {
        existingSection.style.display = 'block';
        newSection.style.display = 'none';
        if (existingGuestSelect) existingGuestSelect.required = true;
      }
    });
  });

  // Query conflict-free available rooms dynamically
  async function updateAvailableRooms() {
    const inDate = checkInInput.value;
    const outDate = checkOutInput.value;
    if (!inDate || !outDate) return;

    if (outDate <= inDate) {
      roomSelect.innerHTML = '<option value="">⚠️ Check-out must be after check-in</option>';
      lockedRateInput.value = '';
      return;
    }

    try {
      roomSelect.innerHTML = '<option value="">Searching available rooms...</option>';
      const res = await api.get('/rooms/availability', { check_in: inDate, check_out: outDate });
      const rooms = res.data?.rooms || [];

      if (rooms.length === 0) {
        roomSelect.innerHTML = '<option value="">⚠️ No rooms available for selected dates</option>';
        lockedRateInput.value = '';
        return;
      }

      roomSelect.innerHTML = `<option value="">-- Select Available Room (${rooms.length} Available) --</option>`;
      rooms.forEach(r => {
        const isSelected = preselectedRoomId && r.id === preselectedRoomId ? 'selected' : '';
        roomSelect.innerHTML += `
          <option value="${r.id}" data-price="${r.current_price}" ${isSelected}>
            Room #${r.room_number} (Floor ${r.floor}) — ${state.formatMoney(r.current_price)} / night
          </option>
        `;
      });

      // If room was preselected or chosen, update locked rate
      const chosenOpt = roomSelect.selectedOptions[0];
      if (chosenOpt && chosenOpt.dataset.price) {
        lockedRateInput.value = state.formatMoney(chosenOpt.dataset.price);
      } else {
        lockedRateInput.value = '';
      }
    } catch (e) {
      roomSelect.innerHTML = '<option value="">Failed to load availability</option>';
    }
  }

  checkInInput.addEventListener('change', updateAvailableRooms);
  checkOutInput.addEventListener('change', updateAvailableRooms);
  await updateAvailableRooms();

  roomSelect.addEventListener('change', () => {
    const opt = roomSelect.selectedOptions[0];
    if (opt && opt.dataset.price) {
      lockedRateInput.value = state.formatMoney(opt.dataset.price);
    } else {
      lockedRateInput.value = '';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const guestMode = form.querySelector('input[name="res_guest_mode"]:checked').value;
    const roomId = form.room_id.value;
    if (!roomId) {
      showToast('Please select an available room for the reservation.', 'error');
      return;
    }

    const payload = {
      room_id: roomId,
      check_in_date: form.check_in_date.value,
      check_out_date: form.check_out_date.value,
      occupancy_count: parseInt(form.occupancy_count.value, 10),
      deposit_amount: parseFloat(form.deposit_amount.value) || 0,
      notes: form.notes.value
    };

    if (guestMode === 'existing') {
      const guestId = form.guest_id.value;
      if (!guestId) {
        showToast('Please select a registered guest from the dropdown.', 'error');
        return;
      }
      payload.guest_id = guestId;
    } else {
      const fullName = form.new_full_name.value.trim();
      const phone = form.new_phone.value.trim();
      if (!fullName) {
        showToast('Guest full name is required.', 'error');
        return;
      }
      if (!phone) {
        showToast('Guest phone number is required to send confirmation SMS.', 'error');
        return;
      }
      payload.new_guest = {
        full_name: fullName,
        phone: phone,
        email: form.new_email.value.trim(),
        id_number: form.new_id_number.value.trim(),
        id_type: 'National ID'
      };
    }

    const submitBtn = document.getElementById('btn-submit-res');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '⏳ Locking Reservation & Sending SMS...';
    }

    try {
      const res = await api.post('/reservations', payload);
      closeModal();
      showToast(res.message || 'Reservation confirmed successfully!', 'success');
      showToast(`📲 Booking confirmation SMS & Email dispatched to guest!`, 'info');
      router.navigate('reservations');
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Confirm & Lock Reservation';
      }
    }
  });
}

// 3. Regular Check-in Modal
function openCheckInModal(reservation) {
  const content = `
    <div class="modal-header">
      <h3>Check-In: ${reservation.reservation_code}</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="checkin-modal-form">
      <div class="modal-body">
        <div style="background: #f1f5f9; padding: 14px; border-radius: var(--radius); margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <span>Guest: <strong>${reservation.guest_name}</strong></span>
            <span>Room: <strong>#${reservation.room_number}</strong></span>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>Agreed Rate: <strong>${state.formatMoney(reservation.agreed_room_rate)}</strong></span>
            <span>Duration: <strong>${reservation.nights} Night(s)</strong></span>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Confirm Occupants (Max 2 Guests)</label>
            <select class="form-control" name="occupancy_count">
              <option value="1" ${reservation.occupancy_count === 1 ? 'selected' : ''}>1 Guest</option>
              <option value="2" ${reservation.occupancy_count === 2 ? 'selected' : ''}>2 Guests</option>
            </select>
          </div>
          <div class="form-group">
            <label>Additional Deposit / Payment (${state.hotelSettings.hotel_currency_symbol})</label>
            <input type="number" class="form-control" name="deposit_amount" value="${reservation.deposit_amount || 0}">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Payment Method</label>
            <select class="form-control" name="payment_method">
              <option value="Cash">Cash</option>
              <option value="Mobile Money">Mobile Money (MTN / Airtel)</option>
              <option value="Card/POS">Credit / Debit Card (POS)</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <div class="form-group">
            <label>Payment Reference</label>
            <input type="text" class="form-control" name="payment_ref" placeholder="Optional reference">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Complete Check-In & Hand Key</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('checkin-modal-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/frontoffice/checkin', {
        reservation_id: reservation.id,
        occupancy_count: parseInt(form.occupancy_count.value, 10),
        deposit_amount: parseFloat(form.deposit_amount.value) || 0,
        payment_method: form.payment_method.value,
        payment_ref: form.payment_ref.value
      });

      closeModal();
      showToast(res.message, 'success');
      router.navigate('room-rack');
    } catch (err) {
      // Handled
    }
  });
}

// 4. Check-out Modal with Balance Settlement & Room -> Dirty Transition
async function openCheckOutModal(stayId) {
  const stays = await api.get('/frontoffice/stays');
  const stay = stays.data.find(s => s.id === stayId);
  if (!stay) {
    showToast('Stay record not found', 'error');
    return;
  }

  const folio = stay.folio;
  const balance = folio?.balance || 0;

  const content = `
    <div class="modal-header">
      <h3>Guest Check-Out & Folio Settlement: Room #${stay.room?.room_number}</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="checkout-form">
      <div class="modal-body">
        <div style="background: #f8fafc; border: 1px solid var(--border-color); padding: 16px; border-radius: var(--radius); margin-bottom: 20px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>Guest Name:</span>
            <strong>${stay.guest?.full_name}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>Total Folio Charges:</span>
            <strong>${state.formatMoney(folio?.total_charges || 0)}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>Total Payments & Credits:</span>
            <strong style="color: var(--success);">${state.formatMoney((folio?.total_payments || 0) + (folio?.total_credits || 0))}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 16px; font-weight: 800; border-top: 1px dashed #cbd5e1; padding-top: 10px;">
            <span>Outstanding Balance Due:</span>
            <span style="color: ${balance > 0 ? 'var(--danger)' : 'var(--success)'};">${state.formatMoney(balance)}</span>
          </div>
        </div>

        ${balance > 0.01 ? `
          <div style="background: #fffbeb; border: 1px solid #fde68a; padding: 12px; border-radius: var(--radius); margin-bottom: 16px; font-size: 12.5px;">
            ⚠️ An outstanding balance of <strong>${state.formatMoney(balance)}</strong> must be settled before checkout.
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Settlement Payment (${state.hotelSettings.hotel_currency_symbol})</label>
              <input type="number" class="form-control" name="payment_amount" value="${balance}" required>
            </div>
            <div class="form-group">
              <label>Payment Method</label>
              <select class="form-control" name="payment_method">
                <option value="Cash">Cash</option>
                <option value="Mobile Money">Mobile Money (MTN / Airtel)</option>
                <option value="Card/POS">Credit / Debit Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>
        ` : `
          <div style="background: #ecfdf5; border: 1px solid #a7f3d0; padding: 12px; border-radius: var(--radius); margin-bottom: 16px; font-size: 13px; color: var(--success);">
            ✓ Folio is fully settled. Room #${stay.room?.room_number} will automatically transition to <strong>Dirty</strong> for housekeeping.
          </div>
        `}
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-danger">Confirm Settlement & Check Out</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('checkout-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {};
    if (balance > 0.01) {
      payload.payment_amount = parseFloat(form.payment_amount.value);
      payload.payment_method = form.payment_method.value;
      payload.payment_ref = `CHKOUT-${Date.now()}`;
    }

    try {
      const res = await api.post(`/frontoffice/checkout/${stayId}`, payload);
      closeModal();
      showToast(res.message, 'success');
      // Prompt invoice view
      if (res.data?.invoice?.id) {
        openInvoiceModal(res.data.invoice.id);
      } else {
        router.navigate('room-rack');
      }
    } catch (err) {
      // Handled
    }
  });
}

// 5. Folio Modal with Itemized Charges, Add Charge & Add Payment
async function openFolioModal(folioId) {
  const res = await api.get(`/billing/folios/${folioId}`);
  const folio = res.data;

  const content = `
    <div class="modal-header">
      <div>
        <h3>Guest Folio: ${folio.folio_number}</h3>
        <p style="font-size: 12px; color: var(--text-muted);">${folio.guest?.full_name} • Room #${folio.room?.room_number}</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <!-- Balance Highlights -->
      <div class="folio-summary-bar">
        <div class="folio-stat-item">
          <div class="folio-stat-label">Total Charges</div>
          <div class="folio-stat-val" style="color: #1e3a8a;">${state.formatMoney(folio.total_charges)}</div>
        </div>
        <div class="folio-stat-item">
          <div class="folio-stat-label">Payments Made</div>
          <div class="folio-stat-val" style="color: var(--success);">${state.formatMoney(folio.total_payments)}</div>
        </div>
        <div class="folio-stat-item">
          <div class="folio-stat-label">Discounts / Credits</div>
          <div class="folio-stat-val" style="color: var(--warning);">${state.formatMoney(folio.total_credits)}</div>
        </div>
        <div class="folio-stat-item">
          <div class="folio-stat-label">Balance Due</div>
          <div class="folio-stat-val" style="color: ${folio.balance > 0 ? 'var(--danger)' : 'var(--success)'};">
            ${state.formatMoney(folio.balance)}
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div style="display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap;">
        <button class="btn btn-primary btn-sm" id="btn-folio-add-charge">+ Post Charge (F&B / Laundry)</button>
        <button class="btn btn-success btn-sm" id="btn-folio-add-payment">+ Record Payment</button>
        ${state.hasPermission('folios:discount') ? `<button class="btn btn-secondary btn-sm" id="btn-folio-discount">Apply Discount</button>` : ''}
      </div>

      <!-- Itemized Ledger -->
      <div class="table-card" style="margin-bottom: 20px;">
        <div style="padding: 10px 14px; background: #f8fafc; font-weight: 700; font-size: 13px;">Itemized Charges</div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${folio.items.map(item => `
                <tr>
                  <td><span class="room-status-badge badge-Cleaning">${item.category}</span></td>
                  <td>${item.description}</td>
                  <td>${item.quantity}</td>
                  <td>${state.formatMoney(item.unit_price)}</td>
                  <td><strong>${state.formatMoney(item.total_amount)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Payments Table -->
      <div class="table-card">
        <div style="padding: 10px 14px; background: #f8fafc; font-weight: 700; font-size: 13px;">Payments & Receipts</div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${folio.payments.length === 0 ? '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No payments recorded yet.</td></tr>' : ''}
              ${folio.payments.map(p => `
                <tr>
                  <td><strong>${p.payment_number}</strong></td>
                  <td style="color: var(--success); font-weight: 700;">${state.formatMoney(p.amount)}</td>
                  <td>${p.payment_method}</td>
                  <td style="font-size: 12px;">${p.reference_number || '—'}</td>
                  <td><span class="room-status-badge badge-Available">${p.status}</span></td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="openReceiptModal('${p.id}')">Print Receipt</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary modal-close">Close</button>
    </div>
  `;

  showModal(content, 'modal-lg');

  document.getElementById('btn-folio-add-charge')?.addEventListener('click', () => {
    openAddChargeModal(folioId);
  });

  document.getElementById('btn-folio-add-payment')?.addEventListener('click', () => {
    openAddPaymentModal(folioId);
  });

  document.getElementById('btn-folio-discount')?.addEventListener('click', () => {
    openDiscountModal(folioId);
  });
}

function openAddChargeModal(folioId) {
  const content = `
    <div class="modal-header">
      <h3>Post Additional Guest Charge</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="add-charge-form">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Charge Category *</label>
            <select class="form-control" name="category" required>
              <option value="Restaurant">Restaurant & Dining</option>
              <option value="Laundry">Laundry Service</option>
              <option value="Beverage">Mini-Bar / Beverage</option>
              <option value="Room Service">Room Service</option>
              <option value="Other">Other Service</option>
            </select>
          </div>
          <div class="form-group">
            <label>Quantity *</label>
            <input type="number" class="form-control" name="quantity" value="1" min="1" required>
          </div>
        </div>

        <div class="form-group">
          <label>Description *</label>
          <input type="text" class="form-control" name="description" placeholder="e.g. Grilled Chicken & Chips" required>
        </div>

        <div class="form-group">
          <label>Unit Price (${state.hotelSettings.hotel_currency_symbol}) *</label>
          <input type="number" class="form-control" name="unit_price" placeholder="e.g. 35000" required>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Post to Folio</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('add-charge-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post(`/billing/folios/${folioId}/charges`, {
        category: form.category.value,
        description: form.description.value,
        quantity: parseInt(form.quantity.value, 10),
        unit_price: parseFloat(form.unit_price.value)
      });
      showToast('Charge posted to guest folio', 'success');
      openFolioModal(folioId);
    } catch (err) {
      // Handled
    }
  });
}

function openAddPaymentModal(folioId) {
  const content = `
    <div class="modal-header">
      <h3>Record Payment / Deposit</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="add-payment-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Payment Amount (${state.hotelSettings.hotel_currency_symbol}) *</label>
          <input type="number" class="form-control" name="amount" required>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Payment Method *</label>
            <select class="form-control" name="payment_method" required>
              <option value="Cash">Cash</option>
              <option value="Mobile Money">Mobile Money (MTN / Airtel)</option>
              <option value="Card/POS">Credit / Debit Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <div class="form-group">
            <label>Reference Number</label>
            <input type="text" class="form-control" name="reference_number" placeholder="e.g. MTN-992011">
          </div>
        </div>

        <div class="form-group">
          <label>Notes</label>
          <input type="text" class="form-control" name="notes" placeholder="e.g. Received at reception desk">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-success">Record Payment</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('add-payment-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/billing/folios/${folioId}/payments`, {
        amount: parseFloat(form.amount.value),
        payment_method: form.payment_method.value,
        reference_number: form.reference_number.value,
        notes: form.notes.value
      });
      showToast('Payment recorded successfully', 'success');
      // Prompt print receipt
      if (res.data?.payment?.id) {
        openReceiptModal(res.data.payment.id);
      } else {
        openFolioModal(folioId);
      }
    } catch (err) {
      // Handled
    }
  });
}

function openDiscountModal(folioId) {
  const content = `
    <div class="modal-header">
      <h3>Authorize Guest Discount</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="discount-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Discount Amount (${state.hotelSettings.hotel_currency_symbol}) *</label>
          <input type="number" class="form-control" name="amount" required>
        </div>
        <div class="form-group">
          <label>Manager Authorization Reason *</label>
          <textarea class="form-control" name="reason" placeholder="State reason for granting discount..." required></textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Apply Discount</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('discount-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post(`/billing/folios/${folioId}/discounts`, {
        amount: parseFloat(form.amount.value),
        reason: form.reason.value
      });
      showToast('Discount credit posted', 'success');
      openFolioModal(folioId);
    } catch (err) {
      // Handled
    }
  });
}

// 6. View & Print Official Tax Invoice
async function openInvoiceModal(invoiceId) {
  const res = await api.get(`/invoices/${invoiceId}`);
  const data = res.data;
  const inv = data.invoice;
  const h = data.hotel;

  const content = `
    <div class="modal-header">
      <div>
        <h3>Official Tax Invoice: ${inv.invoice_number}</h3>
        <p style="font-size: 12px; color: var(--text-muted);">${h.name} • ${data.guest?.full_name || 'Guest'}</p>
      </div>
      <div style="display: flex; gap: 8px;">
        <button class="btn btn-alert-sms btn-sm" id="btn-modal-send-invoice-sms">📲 Send SMS</button>
        <button class="btn btn-secondary btn-sm" id="btn-modal-send-invoice-email">✉️ Send Email</button>
        <button class="btn btn-primary btn-sm" onclick="window.print()">🖨️ Print Tax Invoice</button>
        <button class="modal-close">&times;</button>
      </div>
    </div>
    <div class="modal-body">
      <div class="invoice-paper" style="background: white; padding: 24px 28px; border-radius: var(--radius); border: 1px solid var(--border-color); box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
        <!-- Top Branding Header -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e3a8a; padding-bottom: 16px; margin-bottom: 20px;">
          <div style="display: flex; gap: 14px; align-items: center;">
            <img src="/images/logo.svg" alt="RM Logo" style="width: 52px; height: 52px; border-radius: 8px;">
            <div>
              <h2 style="color: #0a192f; font-size: 22px; margin: 0; font-weight: 800; letter-spacing: 0.5px;">${h.name}</h2>
              <p style="font-size: 12px; color: #475569; margin: 3px 0 0;">${h.address}</p>
              <p style="font-size: 12px; color: #475569; margin: 2px 0 0;">Tel: <strong>${h.phone}</strong> | Email: <strong>${h.email}</strong></p>
              <p style="font-size: 11.5px; color: #1e3a8a; margin: 2px 0 0; font-weight: 600;">Tax Identification No (TIN): ${h.taxId || 'TIN-1008492011'} | VAT: 18.0%</p>
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 20px; font-weight: 900; color: #1e3a8a; letter-spacing: 1px;">TAX INVOICE</div>
            <p style="font-size: 13.5px; margin: 4px 0 0;"><strong>Invoice No:</strong> <span style="font-family: monospace; font-weight: 800; font-size: 14px;">${inv.invoice_number}</span></p>
            <p style="font-size: 12.5px; color: #475569; margin: 2px 0 0;"><strong>Issue Date:</strong> ${inv.issue_date}</p>
            <p style="font-size: 12px; color: #64748b; margin: 2px 0 4px;"><strong>Stay Code:</strong> ${data.stay?.stay_code || '—'}</p>
            <span class="room-status-badge ${inv.status === 'Paid' ? 'badge-Available' : 'badge-Maintenance'}" style="font-size: 11px; padding: 3px 10px;">${inv.status.toUpperCase()}</span>
          </div>
        </div>

        <!-- Guest Particulars & Stay Details (2-Column Grid) -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 22px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 18px;">
          <div>
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e3a8a; margin-bottom: 6px; letter-spacing: 0.5px;">Billed To (Guest Profile):</div>
            <div style="font-size: 15px; font-weight: 800; color: #0f172a;">${data.guest?.full_name || 'Guest'}</div>
            <div style="font-size: 12.5px; color: #475569; margin-top: 2px;">📞 ${data.guest?.phone || 'No phone'} | ✉️ ${data.guest?.email || 'No email'}</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;"><strong>${data.guest?.id_type || 'National ID'}:</strong> ${data.guest?.id_number || 'On File'} • <strong>Nationality:</strong> ${data.guest?.nationality || 'Ugandan'}</div>
            ${data.guest?.address ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">📍 ${data.guest.address}</div>` : ''}
          </div>
          <div>
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e3a8a; margin-bottom: 6px; letter-spacing: 0.5px;">Accommodation Particulars:</div>
            <div style="font-size: 13.5px; color: #0f172a;"><strong>Room Assigned:</strong> Room #${data.room?.room_number || 'N/A'} (Floor ${data.room?.floor || 1})</div>
            <div style="font-size: 12.5px; color: #475569; margin-top: 2px;"><strong>Check-In:</strong> ${data.stay ? new Date(data.stay.check_in_time).toLocaleString() : 'N/A'}</div>
            <div style="font-size: 12.5px; color: #475569; margin-top: 2px;"><strong>Check-Out:</strong> ${data.stay?.actual_check_out_time ? new Date(data.stay.actual_check_out_time).toLocaleString() : (data.stay ? new Date(data.stay.expected_check_out_time).toLocaleDateString() : 'N/A')}</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;"><strong>Occupancy:</strong> ${data.stay?.occupancy_count || 1} Guest(s) (1 Bed • Max 2 Guests)</div>
          </div>
        </div>

        <!-- Itemized Charges Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background: #0f2744; color: white;">
              <th style="padding: 10px 12px; text-align: left; font-size: 12px; font-weight: 700;">Item / Service Description</th>
              <th style="padding: 10px 12px; text-align: center; font-size: 12px; font-weight: 700; width: 80px;">Qty</th>
              <th style="padding: 10px 12px; text-align: right; font-size: 12px; font-weight: 700; width: 140px;">Unit Rate</th>
              <th style="padding: 10px 12px; text-align: right; font-size: 12px; font-weight: 700; width: 150px;">Total (UGX)</th>
            </tr>
          </thead>
          <tbody>
            ${data.items.length === 0 ? '<tr><td colspan="4" style="text-align: center; padding: 12px; color: #94a3b8;">No folio charge items recorded.</td></tr>' : ''}
            ${data.items.map((item, idx) => `
              <tr style="border-bottom: 1px solid #e2e8f0; background: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                <td style="padding: 10px 12px; font-size: 13px;">${item.description}</td>
                <td style="padding: 10px 12px; text-align: center; font-size: 13px;">${item.quantity}</td>
                <td style="padding: 10px 12px; text-align: right; font-size: 13px;">${state.formatMoney(item.unit_price)}</td>
                <td style="padding: 10px 12px; text-align: right; font-size: 13px; font-weight: 700;">${state.formatMoney(item.total_amount)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <!-- Financial Totals Summary & Payment Records Grid -->
        <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 20px; margin-bottom: 24px;">
          <!-- Payments Received Table -->
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e3a8a; margin-bottom: 8px;">Settlement & Payment Details:</div>
            ${data.payments && data.payments.length > 0 ? `
              <table style="width: 100%; border-collapse: collapse; font-size: 11.5px;">
                <thead>
                  <tr style="border-bottom: 1px solid #cbd5e1; color: #64748b;">
                    <th style="text-align: left; padding: 4px 0;">Method</th>
                    <th style="text-align: left; padding: 4px 0;">Reference</th>
                    <th style="text-align: right; padding: 4px 0;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.payments.map(p => `
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                      <td style="padding: 6px 0;"><strong>${p.payment_method}</strong></td>
                      <td style="padding: 6px 0; color: #64748b;">${p.reference_number || 'Cash'}</td>
                      <td style="padding: 6px 0; text-align: right; font-weight: 700; color: #059669;">${state.formatMoney(p.amount)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<div style="font-size: 12px; color: #94a3b8; font-style: italic;">No payment transactions posted yet.</div>'}
          </div>

          <!-- Totals Breakdown -->
          <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px 16px;">
            <div style="display: flex; justify-content: space-between; padding: 3px 0; font-size: 13px; color: #475569;">
              <span>Subtotal (Net Charges):</span>
              <span>${state.formatMoney(inv.subtotal)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 3px 0; font-size: 13px; color: #475569;">
              <span>VAT / Tax (18% Included):</span>
              <span>${state.formatMoney(inv.tax || 0)}</span>
            </div>
            ${inv.discount > 0 ? `
              <div style="display: flex; justify-content: space-between; padding: 3px 0; font-size: 13px; color: #dc2626;">
                <span>Authorized Discounts:</span>
                <span>- ${state.formatMoney(inv.discount)}</span>
              </div>
            ` : ''}
            <div style="display: flex; justify-content: space-between; padding: 8px 0 4px; font-size: 15px; font-weight: 800; border-top: 1.5px solid #0f2744; margin-top: 4px;">
              <span>Total Invoice Amount:</span>
              <span style="color: #0f2744;">${state.formatMoney(inv.total)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 13.5px; font-weight: 700; color: #059669;">
              <span>Total Paid:</span>
              <span>${state.formatMoney(inv.paid_amount)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 6px 0; border-top: 1px dashed #cbd5e1; font-size: 14px; font-weight: 800;">
              <span>Balance Due:</span>
              <span style="color: ${inv.balance > 0 ? '#dc2626' : '#059669'};">${state.formatMoney(inv.balance)}</span>
            </div>
          </div>
        </div>

        <!-- Sign-off & Stamp Section (High Fidelity Printing) -->
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; margin-top: 24px; padding-top: 16px; border-top: 1px dashed #cbd5e1; font-size: 11.5px;">
          <div>
            <div style="color: #64748b; margin-bottom: 28px;">Prepared / Issued By:</div>
            <div style="border-bottom: 1px solid #334155; width: 85%;"></div>
            <div style="margin-top: 4px; font-weight: 700;">Front Desk Cashier</div>
          </div>
          <div>
            <div style="color: #64748b; margin-bottom: 28px;">Guest Signature:</div>
            <div style="border-bottom: 1px solid #334155; width: 85%;"></div>
            <div style="margin-top: 4px; font-weight: 700;">${data.guest?.full_name || 'Guest'}</div>
          </div>
          <div style="text-align: center;">
            <div style="display: inline-block; border: 1.5px dashed #1e3a8a; border-radius: 6px; padding: 12px 18px; color: #1e3a8a; font-weight: 800; text-transform: uppercase; font-size: 11px;">
              Official Hotel Stamp<br><span style="font-size: 9px; font-weight: normal; color: #64748b;">Rhodium Motel Kasangati</span>
            </div>
          </div>
        </div>

        <div style="text-align: center; border-top: 1px solid #e2e8f0; margin-top: 20px; padding-top: 14px; font-size: 11.5px; color: #64748b;">
          All prices include 18% VAT where applicable. Thank you for staying with <strong>${h.name}</strong>! We look forward to hosting you again.
        </div>
      </div>
    </div>
  `;

  showModal(content, 'modal-lg');

  const invoiceSmsBtn = document.getElementById('btn-modal-send-invoice-sms');
  if (invoiceSmsBtn) {
    invoiceSmsBtn.addEventListener('click', async () => {
      invoiceSmsBtn.disabled = true;
      invoiceSmsBtn.innerHTML = '⏳ Sending SMS...';
      try {
        const notifyRes = await api.post('/notifications/invoice', { invoice_id: invoiceId });
        showToast(`Tax invoice SMS sent to ${notifyRes.data?.data?.guest_name || 'Guest'} (${notifyRes.data?.data?.phone || ''})!`, 'success');
        invoiceSmsBtn.innerHTML = '✓ SMS Dispatched';
        invoiceSmsBtn.style.background = 'var(--success)';
      } catch (err) {
        showToast(`SMS error: ${err.message}`, 'error');
        invoiceSmsBtn.disabled = false;
        invoiceSmsBtn.innerHTML = '📲 Send SMS';
      }
    });
  }

  const invoiceEmailBtn = document.getElementById('btn-modal-send-invoice-email');
  if (invoiceEmailBtn) {
    invoiceEmailBtn.addEventListener('click', async () => {
      invoiceEmailBtn.disabled = true;
      invoiceEmailBtn.innerHTML = '⏳ Sending Email...';
      try {
        const notifyRes = await api.post('/notifications/invoice', { invoice_id: invoiceId });
        showToast(`Tax invoice email sent to ${notifyRes.data?.data?.guest_name || 'Guest'} (${notifyRes.data?.data?.email || ''})!`, 'success');
        invoiceEmailBtn.innerHTML = '✓ Email Dispatched';
        invoiceEmailBtn.style.background = 'var(--success)';
        invoiceEmailBtn.style.color = '#fff';
      } catch (err) {
        showToast(`Email error: ${err.message}`, 'error');
        invoiceEmailBtn.disabled = false;
        invoiceEmailBtn.innerHTML = '✉️ Send Email';
      }
    });
  }
}

// 7. View & Print Official Payment Receipt
async function openReceiptModal(paymentId) {
  const res = await api.get(`/invoices/receipts/${paymentId}`);
  const r = res.data;
  const h = r.hotel;

  const content = `
    <div class="modal-header">
      <h3>Official Receipt: ${r.receipt_number}</h3>
      <div style="display: flex; gap: 8px;">
        <button class="btn btn-primary btn-sm" onclick="window.print()">🖨️ Print Receipt</button>
        <button class="modal-close">&times;</button>
      </div>
    </div>
    <div class="modal-body">
      <div class="receipt-paper" style="background: white; border: 1px solid var(--border-color); padding: 24px; border-radius: var(--radius); max-width: 480px; margin: 0 auto;">
        <div style="text-align: center; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 16px;">
          <h3 style="color: #1e3a8a;">${h.name}</h3>
          <p style="font-size: 11.5px; color: var(--text-secondary);">${h.address}</p>
          <p style="font-size: 11.5px; color: var(--text-secondary);">${h.phone}</p>
          <h4 style="margin-top: 8px; text-transform: uppercase;">Official Cashier Receipt</h4>
        </div>

        <div style="font-size: 13px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Receipt #:</span>
            <strong>${r.receipt_number}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Date & Time:</span>
            <span>${new Date(r.payment.created_at).toLocaleString()}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Received From:</span>
            <strong>${r.guest?.full_name}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Room Assigned:</span>
            <span>Room #${r.room_number}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Payment Method:</span>
            <strong>${r.payment.payment_method}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Reference:</span>
            <span>${r.payment.reference_number || '—'}</span>
          </div>
        </div>

        <div style="background: #f1f5f9; padding: 12px; border-radius: var(--radius); text-align: center; margin-bottom: 16px;">
          <div style="font-size: 12px; text-transform: uppercase; color: var(--text-secondary);">Amount Received</div>
          <div style="font-size: 22px; font-weight: 800; color: var(--success);">${state.formatMoney(r.payment.amount)}</div>
        </div>

        <div style="font-size: 12.5px; border-top: 1px dashed #cbd5e1; padding-top: 10px;">
          <div style="display: flex; justify-content: space-between;">
            <span>Cashier / Staff:</span>
            <span>${r.received_by}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-top: 4px;">
            <span>Outstanding Folio Balance:</span>
            <strong>${state.formatMoney(r.balance_remaining)}</strong>
          </div>
        </div>

        <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--border-color); display: flex; gap: 8px; justify-content: center;">
          <button type="button" class="btn btn-alert-sms btn-sm" id="btn-modal-send-receipt-sms">
            📲 Send SMS Receipt
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-modal-send-receipt-email">
            ✉️ Send Email Receipt
          </button>
        </div>
      </div>
    </div>
  `;

  showModal(content);

  const smsBtn = document.getElementById('btn-modal-send-receipt-sms');
  if (smsBtn) {
    smsBtn.addEventListener('click', async () => {
      smsBtn.disabled = true;
      smsBtn.innerHTML = '⏳ Sending SMS...';
      try {
        const notifyRes = await api.post('/notifications/receipt', { payment_id: paymentId });
        showToast(`Receipt SMS successfully sent to ${notifyRes.data?.data?.guest_name || 'Guest'} (${notifyRes.data?.data?.phone || ''})!`, 'success');
        smsBtn.innerHTML = '✓ SMS Delivered';
        smsBtn.style.background = 'var(--success)';
      } catch (err) {
        showToast(`SMS error: ${err.message}`, 'error');
        smsBtn.disabled = false;
        smsBtn.innerHTML = '📲 Send SMS Receipt';
      }
    });
  }

  const emailBtn = document.getElementById('btn-modal-send-receipt-email');
  if (emailBtn) {
    emailBtn.addEventListener('click', async () => {
      emailBtn.disabled = true;
      emailBtn.innerHTML = '⏳ Sending Email...';
      try {
        const notifyRes = await api.post('/notifications/receipt', { payment_id: paymentId });
        showToast(`Receipt Email delivered to ${notifyRes.data?.data?.guest_name || 'Guest'} (${notifyRes.data?.data?.email || ''})!`, 'success');
        emailBtn.innerHTML = '✓ Email Sent';
        emailBtn.style.background = 'var(--success)';
        emailBtn.style.color = '#fff';
      } catch (err) {
        showToast(`Email error: ${err.message}`, 'error');
        emailBtn.disabled = false;
        emailBtn.innerHTML = '✉️ Send Email Receipt';
      }
    });
  }
}

// Global Checkout Alert Dispatcher
async function sendGuestCheckoutAlert(stayId, guestName) {
  try {
    showToast(`Sending checkout reminder to ${guestName}...`, 'info');
    const res = await api.post('/notifications/checkout-alert', { stay_id: stayId });
    showToast(`Checkout alert SMS & Email sent to ${guestName}!`, 'success');
  } catch (e) {
    showToast(`Failed to send alert: ${e.message}`, 'error');
  }
}

// 8. Room Rate History Modal
async function openRateHistoryModal(roomId) {
  const [roomRes, historyRes] = await Promise.all([
    api.get(`/rooms/${roomId}`),
    api.get(`/rooms/${roomId}/rate-history`)
  ]);

  const room = roomRes.data;
  const history = historyRes.data;

  const content = `
    <div class="modal-header">
      <div>
        <h3>Pricing History: Room #${room.room_number}</h3>
        <p style="font-size: 12px; color: var(--text-muted);">Current Active Rate: ${state.formatMoney(room.current_price)} / night</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="table-card">
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Effective Date</th>
                <th>Rate / Night</th>
                <th>Reason for Change</th>
                <th>Changed By</th>
              </tr>
            </thead>
            <tbody>
              ${history.map(h => `
                <tr>
                  <td style="font-size: 12.5px;">${new Date(h.effective_from).toLocaleString()}</td>
                  <td><strong style="color: #1e3a8a;">${state.formatMoney(h.rate)}</strong></td>
                  <td>${h.reason || 'General Rate Adjustment'}</td>
                  <td>${h.changed_by_name || 'System Admin'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary modal-close">Close</button>
    </div>
  `;

  showModal(content);
}

// 9. Update Room Price Modal
function openUpdatePriceModal(roomId, currentPrice) {
  const content = `
    <div class="modal-header">
      <h3>Adjust Individual Room Price</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="update-price-form">
      <div class="modal-body">
        <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 16px;">
          Note: Adjusting this room rate attaches to future reservations. Existing reservations and in-house stays retain their agreed locked rate.
        </p>
        <div class="form-group">
          <label>Current Room Rate</label>
          <input type="text" class="form-control" value="${state.formatMoney(currentPrice)}" disabled>
        </div>
        <div class="form-group">
          <label>New Room Rate (${state.hotelSettings.hotel_currency_symbol}) *</label>
          <input type="number" class="form-control" name="new_price" placeholder="e.g. 120000" required>
        </div>
        <div class="form-group">
          <label>Audit Reason for Price Adjustment *</label>
          <input type="text" class="form-control" name="reason" placeholder="e.g. High season adjustment, holiday promo" required>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Save New Rate & Archive</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('update-price-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/rooms/${roomId}/price`, {
        new_price: parseFloat(form.new_price.value),
        reason: form.reason.value
      });
      closeModal();
      showToast('Room price updated and archived in rate history', 'success');
      router.navigate('rooms');
    } catch (err) {
      // Handled
    }
  });
}

// 10. Change Room Status Modal
function openChangeStatusModal(roomId, currentStatus) {
  const content = `
    <div class="modal-header">
      <h3>Set Room Operational Status</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="change-status-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Current Status: <strong>${currentStatus}</strong></label>
          <select class="form-control" name="status" required>
            <option value="Available" ${currentStatus === 'Available' ? 'selected' : ''}>Available (Ready for guests)</option>
            <option value="Dirty" ${currentStatus === 'Dirty' ? 'selected' : ''}>Dirty (Needs housekeeping)</option>
            <option value="Cleaning" ${currentStatus === 'Cleaning' ? 'selected' : ''}>Cleaning (Housekeeper in room)</option>
            <option value="Inspected" ${currentStatus === 'Inspected' ? 'selected' : ''}>Inspected (Approved by supervisor)</option>
            <option value="Maintenance" ${currentStatus === 'Maintenance' ? 'selected' : ''}>Maintenance (Offline for repairs)</option>
            <option value="Out of Order" ${currentStatus === 'Out of Order' ? 'selected' : ''}>Out of Order (Offline)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Status Change Notes</label>
          <input type="text" class="form-control" name="notes" placeholder="e.g. Plumbing check, deep clean completed">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Update Status</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('change-status-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/rooms/${roomId}/status`, {
        status: form.status.value,
        notes: form.notes.value
      });
      closeModal();
      showToast('Room status updated', 'success');
      router.navigate(state.currentRoute);
    } catch (err) {
      // Handled
    }
  });
}

// 11. Record Hotel Expense Modal
function openExpenseModal() {
  const todayStr = new Date().toISOString().split('T')[0];

  const content = `
    <div class="modal-header">
      <h3>Record Operational Hotel Expense</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="expense-modal-form">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Expense Category *</label>
            <select class="form-control" name="category" required>
              <option value="Food & Beverage">Food & Beverage (Market/Kitchen)</option>
              <option value="Utilities">Utilities (Water NWSC, Electricity UMEME)</option>
              <option value="Maintenance">Maintenance & Repairs</option>
              <option value="Housekeeping Supplies">Housekeeping Supplies & Toiletries</option>
              <option value="Staff/Wages">Staff Casual Wages & Allowances</option>
              <option value="Administrative">Administrative & Office Supplies</option>
              <option value="Other">Other Expenses</option>
            </select>
          </div>
          <div class="form-group">
            <label>Expense Date *</label>
            <input type="date" class="form-control" name="expense_date" value="${todayStr}" required>
          </div>
        </div>

        <div class="form-group">
          <label>Description of Expense *</label>
          <input type="text" class="form-control" name="description" placeholder="e.g. Fresh market fish & vegetables purchase" required>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Amount (${state.hotelSettings.hotel_currency_symbol}) *</label>
            <input type="number" class="form-control" name="amount" required>
          </div>
          <div class="form-group">
            <label>Payment Method *</label>
            <select class="form-control" name="payment_method" required>
              <option value="Cash">Cash</option>
              <option value="Mobile Money">Mobile Money</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card/POS">Credit / Debit Card</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label>Receipt / Voucher Reference Number</label>
          <input type="text" class="form-control" name="reference_number" placeholder="e.g. VOUCH-092">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Record Expense</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('expense-modal-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post('/accounting/expenses', {
        category: form.category.value,
        expense_date: form.expense_date.value,
        description: form.description.value,
        amount: parseFloat(form.amount.value),
        payment_method: form.payment_method.value,
        reference_number: form.reference_number.value
      });
      closeModal();
      showToast('Operational expense recorded', 'success');
      router.navigate('accounting');
    } catch (err) {
      // Handled
    }
  });
}

// 12. Daily Shift Reconciliation Modal
function openReconciliationModal() {
  const todayStr = new Date().toISOString().split('T')[0];

  const content = `
    <div class="modal-header">
      <h3>Daily Shift Cashier Reconciliation</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="recon-modal-form">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Reconciliation Date *</label>
            <input type="date" class="form-control" name="reconciliation_date" value="${todayStr}" required>
          </div>
          <div class="form-group">
            <label>Shift *</label>
            <select class="form-control" name="shift" required>
              <option value="Day Shift">Day Shift (07:00 - 15:00)</option>
              <option value="Evening Shift">Evening Shift (15:00 - 23:00)</option>
              <option value="Night Shift">Night Shift (23:00 - 07:00)</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Opening Cash Float (${state.hotelSettings.hotel_currency_symbol}) *</label>
            <input type="number" class="form-control" name="opening_cash" value="100000" required>
          </div>
          <div class="form-group">
            <label>Actual Physical Cash Counted (${state.hotelSettings.hotel_currency_symbol}) *</label>
            <input type="number" class="form-control" name="actual_cash_counted" placeholder="Count notes & coins in drawer" required>
          </div>
        </div>

        <div class="form-group">
          <label>Shift Notes / Discrepancy Explanation</label>
          <textarea class="form-control" name="notes" placeholder="Explain any cash overages or shortages..."></textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Submit Reconciliation</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('recon-modal-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/accounting/reconciliations', {
        reconciliation_date: form.reconciliation_date.value,
        shift: form.shift.value,
        opening_cash: parseFloat(form.opening_cash.value) || 0,
        actual_cash_counted: parseFloat(form.actual_cash_counted.value) || 0,
        notes: form.notes.value
      });
      closeModal();
      showToast(res.message, 'success');
      router.navigate('reconciliation');
    } catch (err) {
      // Handled
    }
  });
}

// 13. Register New Guest Modal
function openNewGuestModal() {
  const content = `
    <div class="modal-header">
      <h3>Register New Hotel Guest</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="new-guest-form">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Full Name *</label>
            <input type="text" class="form-control" name="full_name" required>
          </div>
          <div class="form-group">
            <label>Phone Number *</label>
            <input type="text" class="form-control" name="phone" placeholder="+256..." required>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Email Address</label>
            <input type="email" class="form-control" name="email">
          </div>
          <div class="form-group">
            <label>Nationality</label>
            <input type="text" class="form-control" name="nationality" value="Ugandan">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>ID Document Type</label>
            <select class="form-control" name="id_type">
              <option value="National ID">National ID</option>
              <option value="Passport">Passport</option>
              <option value="Driver License">Driver License</option>
            </select>
          </div>
          <div class="form-group">
            <label>ID / Passport Number</label>
            <input type="text" class="form-control" name="id_number">
          </div>
        </div>

        <div class="form-group">
          <label>Address / City</label>
          <input type="text" class="form-control" name="address" placeholder="e.g. Kampala, Uganda">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Guest Record</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('new-guest-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post('/guests', {
        full_name: form.full_name.value,
        phone: form.phone.value,
        email: form.email.value,
        nationality: form.nationality.value,
        id_type: form.id_type.value,
        id_number: form.id_number.value,
        address: form.address.value
      });
      closeModal();
      showToast('Guest registered successfully', 'success');
      router.navigate('guests');
    } catch (err) {
      // Handled
    }
  });
}

// 14. View Guest Profile & History Modal
async function openGuestProfileModal(guestId) {
  const res = await api.get(`/guests/${guestId}`);
  const g = res.data;

  const content = `
    <div class="modal-header">
      <div>
        <h3>Guest Profile: ${g.full_name}</h3>
        <p style="font-size: 12px; color: var(--text-muted);">${g.phone} • ${g.nationality}</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
        <div style="background: #f1f5f9; padding: 14px; border-radius: var(--radius);">
          <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Total Hotel Stays</div>
          <div style="font-size: 20px; font-weight: 800;">${g.total_stays} Stay(s)</div>
        </div>
        <div style="background: #f1f5f9; padding: 14px; border-radius: var(--radius);">
          <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Total Historical Spend</div>
          <div style="font-size: 20px; font-weight: 800; color: var(--success);">${state.formatMoney(g.total_spent)}</div>
        </div>
      </div>

      <h4 style="margin-bottom: 8px;">Previous Stay Records</h4>
      <div class="table-card">
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Stay Code</th>
                <th>Check-In</th>
                <th>Check-Out</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${g.stays.length === 0 ? '<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No stay history.</td></tr>' : ''}
              ${g.stays.map(s => `
                <tr>
                  <td><strong>${s.stay_code}</strong></td>
                  <td>${new Date(s.check_in_time).toLocaleString()}</td>
                  <td>${s.actual_check_out_time ? new Date(s.actual_check_out_time).toLocaleString() : 'In-House'}</td>
                  <td><span class="room-status-badge ${s.status === 'Active' ? 'badge-Occupied' : 'badge-Available'}">${s.status}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary modal-close">Close</button>
    </div>
  `;

  showModal(content, 'modal-lg');
}

// 15. Create Additional Room (Scalability beyond 18 rooms)
function openAddRoomModal() {
  const content = `
    <div class="modal-header">
      <h3>Add New Hotel Room (Expand Capacity)</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="add-room-form">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Room Number *</label>
            <input type="text" class="form-control" name="room_number" placeholder="e.g. 307 or 401" required>
          </div>
          <div class="form-group">
            <label>Floor Number *</label>
            <input type="number" class="form-control" name="floor" min="1" value="1" required>
          </div>
        </div>

        <div class="form-group">
          <label>Individual Room Rate (${state.hotelSettings.hotel_currency_symbol}) *</label>
          <input type="number" class="form-control" name="current_price" placeholder="e.g. 110000" required>
        </div>

        <div class="form-group">
          <label>Room Description</label>
          <input type="text" class="form-control" name="description" placeholder="e.g. Deluxe Single with Balcony">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Room</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('add-room-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post('/rooms', {
        room_number: form.room_number.value.trim(),
        floor: parseInt(form.floor.value, 10),
        current_price: parseFloat(form.current_price.value),
        description: form.description.value
      });
      closeModal();
      showToast('New room added to hotel inventory', 'success');
      router.navigate('rooms');
    } catch (err) {
      // Handled
    }
  });
}

// 16. Create Staff User Account Modal (Admin)
function openNewUserModal() {
  const content = `
    <div class="modal-header">
      <h3>Create Staff User Account</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="new-user-form">
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Full Name *</label>
            <input type="text" class="form-control" name="name" required>
          </div>
          <div class="form-group">
            <label>Email Address *</label>
            <input type="email" class="form-control" name="email" required>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Assign Role *</label>
            <select class="form-control" name="role" required>
              <option value="receptionist">Receptionist (Front Desk)</option>
              <option value="accountant">Accountant (Financial Ledgers)</option>
              <option value="manager">Manager (Operations & Approvals)</option>
              <option value="admin">Administrator (Full Access)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Phone Number</label>
            <input type="text" class="form-control" name="phone">
          </div>
        </div>

        <div class="form-group">
          <label>Initial Password *</label>
          <input type="password" class="form-control" name="password" minlength="6" required>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary">Create User Account</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('new-user-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', {
        name: form.name.value,
        email: form.email.value,
        role: form.role.value,
        phone: form.phone.value,
        password: form.password.value
      });
      closeModal();
      showToast('User account created successfully', 'success');
      router.navigate('users');
    } catch (err) {
      // Handled
    }
  });
}

function openCancelReservationModal(resId) {
  const content = `
    <div class="modal-header">
      <h3>Cancel Reservation</h3>
      <button class="modal-close">&times;</button>
    </div>
    <form id="cancel-res-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Cancellation Reason *</label>
          <textarea class="form-control" name="reason" placeholder="State why this reservation is being cancelled..." required></textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Keep Reservation</button>
        <button type="submit" class="btn btn-danger">Confirm Cancellation</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('cancel-res-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/reservations/${resId}/cancel`, {
        reason: form.reason.value
      });
      closeModal();
      showToast('Reservation cancelled', 'info');
      router.navigate('reservations');
    } catch (err) {
      // Handled
    }
  });
}

// 17. Self-Service Staff Password Reset Modal (from Login screen)
function openResetPasswordModal() {
  const content = `
    <div class="modal-header">
      <div>
        <h3>Staff Password Reset</h3>
        <p style="font-size: 12px; color: var(--text-muted);">Reset your staff account credentials to regain access</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <form id="reset-password-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Registered Staff Work Email *</label>
          <input type="email" class="form-control" name="email" id="reset-email-input" placeholder="e.g. receptionist@hotel.com" required autocomplete="email">
        </div>
        <div class="form-group">
          <label>New Password (Min 6 characters) *</label>
          <input type="password" class="form-control" name="new_password" id="reset-new-password" minlength="6" placeholder="Enter new secure password" required autocomplete="new-password">
        </div>
        <div class="form-group">
          <label>Confirm New Password *</label>
          <input type="password" class="form-control" name="confirm_password" id="reset-confirm-password" minlength="6" placeholder="Re-enter new password" required autocomplete="new-password">
        </div>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 10px 12px; border-radius: var(--radius); font-size: 12px; color: #1e3a8a;">
          ℹ️ Once reset, your security audit log will record the timestamp and IP address. You can immediately log in with your new credentials.
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary" id="btn-submit-reset-pwd">Reset Password Now</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('reset-password-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    const newPassword = form.new_password.value;
    const confirmPassword = form.confirm_password.value;

    if (!email || !newPassword) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match. Please verify.', 'error');
      return;
    }

    const btn = document.getElementById('btn-submit-reset-pwd');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Resetting...';
    }

    try {
      const res = await api.post('/auth/reset-password', {
        email,
        newPassword
      });
      closeModal();
      showToast(res.message || 'Password reset successfully! Please log in.', 'success');
      const emailInput = document.getElementById('login-email');
      const pwdInput = document.getElementById('login-password');
      if (emailInput) emailInput.value = email;
      if (pwdInput) {
        pwdInput.value = '';
        pwdInput.focus();
      }
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Reset Password Now';
      }
    }
  });
}

// 18. Authenticated Staff Change Password Modal
function openChangePasswordModal() {
  const content = `
    <div class="modal-header">
      <div>
        <h3>Change Staff Password</h3>
        <p style="font-size: 12px; color: var(--text-muted);">${state.currentUser?.name} (${state.currentUser?.email})</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <form id="change-password-form">
      <div class="modal-body">
        <div class="form-group">
          <label>Current Account Password *</label>
          <input type="password" class="form-control" name="current_password" required placeholder="Enter your current password">
        </div>
        <div class="form-group">
          <label>New Password (Min 6 characters) *</label>
          <input type="password" class="form-control" name="new_password" minlength="6" required placeholder="Enter new secure password">
        </div>
        <div class="form-group">
          <label>Confirm New Password *</label>
          <input type="password" class="form-control" name="confirm_password" minlength="6" required placeholder="Re-enter new password">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary" id="btn-submit-change-pwd">Update Password</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('change-password-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = form.current_password.value;
    const newPassword = form.new_password.value;
    const confirmPassword = form.confirm_password.value;

    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    const btn = document.getElementById('btn-submit-change-pwd');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Updating...';
    }

    try {
      const res = await api.post('/auth/change-password', {
        currentPassword,
        newPassword
      });
      closeModal();
      showToast(res.message || 'Password changed successfully!', 'success');
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Update Password';
      }
    }
  });
}

// 19. Administrator Reset User Password Modal
function openAdminResetUserModal(userId, userName, userEmail) {
  const content = `
    <div class="modal-header">
      <div>
        <h3>Admin Password Reset</h3>
        <p style="font-size: 12px; color: var(--text-muted);">Reset password for ${userName} (${userEmail})</p>
      </div>
      <button class="modal-close">&times;</button>
    </div>
    <form id="admin-reset-form">
      <div class="modal-body">
        <div class="form-group">
          <label>New Staff Password (Min 6 characters) *</label>
          <input type="password" class="form-control" name="new_password" minlength="6" required placeholder="Enter new password for this user">
        </div>
        <div class="form-group">
          <label>Confirm New Password *</label>
          <input type="password" class="form-control" name="confirm_password" minlength="6" required placeholder="Confirm new password">
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary modal-close">Cancel</button>
        <button type="submit" class="btn btn-primary" id="btn-submit-admin-reset">Set User Password</button>
      </div>
    </form>
  `;

  showModal(content);

  const form = document.getElementById('admin-reset-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPassword = form.new_password.value;
    const confirmPassword = form.confirm_password.value;

    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    try {
      await api.put(`/users/${userId}`, {
        password: newPassword
      });
      closeModal();
      showToast(`Password successfully updated for ${userName}`, 'success');
      router.navigate('users');
    } catch (err) {
      // Handled
    }
  });
}

// ----------------------------------------------------------------------------
// INITIALIZATION & UI EVENT BINDINGS
// ----------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  // 1. Dedicated Login Form Handling
  const loginForm = document.getElementById('login-form');
  const btnSubmitLogin = document.getElementById('btn-submit-login');
  const loginBtnText = document.getElementById('login-btn-text');
  const loginBtnSpinner = document.getElementById('login-btn-spinner');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;

      if (!email || !password) return;

      if (loginBtnText) loginBtnText.textContent = 'Authenticating...';
      if (loginBtnSpinner) loginBtnSpinner.style.display = 'inline-block';
      if (btnSubmitLogin) btnSubmitLogin.disabled = true;

      try {
        await state.login(email, password);
      } catch (err) {
        // Handled via toast
      } finally {
        if (loginBtnText) loginBtnText.textContent = 'Sign In to Operations';
        if (loginBtnSpinner) loginBtnSpinner.style.display = 'none';
        if (btnSubmitLogin) btnSubmitLogin.disabled = false;
      }
    });
  }

  // 2. Show/Hide Password Toggle
  const togglePwdBtn = document.getElementById('btn-toggle-pwd');
  const pwdInput = document.getElementById('login-password');
  if (togglePwdBtn && pwdInput) {
    togglePwdBtn.addEventListener('click', () => {
      const isPwd = pwdInput.type === 'password';
      pwdInput.type = isPwd ? 'text' : 'password';
      togglePwdBtn.textContent = isPwd ? '🙈' : '👁️';
    });
  }

  // 2b. Forgot / Reset Staff Password Link
  document.getElementById('link-forgot-password')?.addEventListener('click', (e) => {
    e.preventDefault();
    openResetPasswordModal();
  });

  // 3. One-Click Staff Role Cards on Login Screen
  document.querySelectorAll('.quick-role-card').forEach(card => {
    card.addEventListener('click', async () => {
      const role = card.dataset.role;
      const creds = state.demoAccounts[role];
      if (!creds) return;

      const emailInput = document.getElementById('login-email');
      const passwordInput = document.getElementById('login-password');
      if (emailInput) emailInput.value = creds.email;
      if (passwordInput) passwordInput.value = creds.password;

      await state.login(creds.email, creds.password);
    });
  });

  // 4. Sign Out Buttons & Change Password in Dropdown
  document.getElementById('btn-logout')?.addEventListener('click', async () => {
    await state.logout();
  });

  document.getElementById('btn-dropdown-change-password')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('role-dropdown-menu')?.classList.remove('show');
    openChangePasswordModal();
  });

  document.getElementById('btn-dropdown-signout')?.addEventListener('click', async () => {
    document.getElementById('role-dropdown-menu')?.classList.remove('show');
    await state.logout();
  });

  // 5. Role Switcher Floating Dropdown
  const dropdownToggle = document.getElementById('btn-role-dropdown-toggle');
  const dropdownMenu = document.getElementById('role-dropdown-menu');

  if (dropdownToggle && dropdownMenu) {
    dropdownToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdownMenu.classList.toggle('show');
    });

    document.addEventListener('click', () => {
      dropdownMenu.classList.remove('show');
    });

    dropdownMenu.querySelectorAll('.role-dropdown-item[data-role]').forEach(item => {
      item.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdownMenu.classList.remove('show');
        const role = item.dataset.role;
        await state.switchRole(role);
      });
    });
  }

  // 6. Mobile Sidebar Drawer Controls
  const menuToggleBtn = document.getElementById('btn-menu-toggle');
  const sidebarCloseBtn = document.getElementById('btn-sidebar-close');
  const sidebar = document.getElementById('sidebar');

  if (menuToggleBtn && sidebar) {
    menuToggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
    });
  }
  if (sidebarCloseBtn && sidebar) {
    sidebarCloseBtn.addEventListener('click', () => {
      sidebar.classList.remove('mobile-open');
    });
  }

  // Close sidebar on item click in mobile
  sidebar?.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      sidebar.classList.remove('mobile-open');
    });
  });

  // 7. Topbar Quick Action Buttons
  document.getElementById('btn-quick-walkin')?.addEventListener('click', () => {
    openWalkInModal();
  });

  document.getElementById('btn-quick-new-res')?.addEventListener('click', () => {
    openReservationModal();
  });

  // 8. Initialize State & Auth Check
  await state.init();
});
