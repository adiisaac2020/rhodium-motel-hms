/**
 * Reservations Management Component
 */

const reservationsComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading reservations...</div>';

    try {
      const res = await api.get('/reservations');
      const reservations = res.data;

      const html = `
        <div class="view-header">
          <div>
            <h2>Guest Reservations</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage bookings, room availability, and guest check-ins</p>
          </div>
          <div class="view-actions">
            <button class="btn btn-primary" onclick="openReservationModal()">+ New Reservation</button>
          </div>
        </div>

        <!-- Filter Bar -->
        <div style="display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap;">
          <input type="text" id="res-search-input" class="form-control" placeholder="Search by guest, phone, or code..." style="max-width: 300px;">
          <select id="res-status-filter" class="form-control" style="max-width: 200px;">
            <option value="">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Checked In">Checked In</option>
            <option value="Checked Out">Checked Out</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table id="reservations-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Guest</th>
                  <th>Room</th>
                  <th>Stay Dates</th>
                  <th>Nights</th>
                  <th>Agreed Rate</th>
                  <th>Total</th>
                  <th>Deposit</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${reservations.length === 0 ? '<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">No reservations found.</td></tr>' : ''}
                ${reservations.map(r => `
                  <tr data-status="${r.status}">
                    <td><strong>${r.reservation_code}</strong></td>
                    <td>
                      <div><strong>${r.guest_name}</strong></div>
                      <div style="font-size: 11.5px; color: var(--text-muted);">${r.guest_phone}</div>
                    </td>
                    <td>Room ${r.room_number}</td>
                    <td>${r.check_in_date} → ${r.check_out_date}</td>
                    <td>${r.nights}</td>
                    <td>${state.formatMoney(r.agreed_room_rate)}</td>
                    <td><strong>${state.formatMoney(r.total_amount)}</strong></td>
                    <td style="color: var(--success);">${state.formatMoney(r.deposit_amount)}</td>
                    <td><span class="room-status-badge badge-${r.status.replace(/\s+/g, '')}">${r.status}</span></td>
                    <td>
                      <div style="display: flex; gap: 6px;">
                        <button class="btn btn-alert-sms btn-sm btn-res-notify" data-id="${r.id}" data-guest="${r.guest_name}" title="Send Confirmation SMS & Email">📲 SMS</button>
                        ${r.status === 'Confirmed' ? `
                          <button class="btn btn-primary btn-sm btn-res-checkin" data-id="${r.id}">Check In</button>
                          <button class="btn btn-danger btn-sm btn-res-cancel" data-id="${r.id}">Cancel</button>
                        ` : ''}
                        ${r.status === 'Checked In' ? `
                          <span style="font-size: 12px; color: var(--success); font-weight: 600;">Active Stay</span>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.innerHTML = html;
      this.attachEvents(container);
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${err.message}</div>`;
    }
  },

  attachEvents(container) {
    const searchInput = container.querySelector('#res-search-input');
    const statusFilter = container.querySelector('#res-status-filter');
    const tableRows = container.querySelectorAll('#reservations-table tbody tr');

    function filterTable() {
      const q = searchInput.value.toLowerCase();
      const status = statusFilter.value;

      tableRows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const rowStatus = row.dataset.status;
        const matchesQuery = !q || text.includes(q);
        const matchesStatus = !status || rowStatus === status;

        row.style.display = matchesQuery && matchesStatus ? '' : 'none';
      });
    }

    if (searchInput) searchInput.addEventListener('input', filterTable);
    if (statusFilter) statusFilter.addEventListener('change', filterTable);

    container.querySelectorAll('.btn-res-checkin').forEach(btn => {
      btn.addEventListener('click', async () => {
        const res = await api.get(`/reservations/${btn.dataset.id}`);
        openCheckInModal(res.data);
      });
    });

    container.querySelectorAll('.btn-res-cancel').forEach(btn => {
      btn.addEventListener('click', () => {
        openCancelReservationModal(btn.dataset.id);
      });
    });

    container.querySelectorAll('.btn-res-notify').forEach(btn => {
      btn.addEventListener('click', async () => {
        const resId = btn.dataset.id;
        const guestName = btn.dataset.guest;
        btn.disabled = true;
        btn.innerHTML = '⏳ Sending...';
        try {
          const res = await api.post('/notifications/reservation', { reservation_id: resId });
          showToast(`Booking confirmation SMS & Email delivered to ${guestName}!`, 'success');
          btn.innerHTML = '✓ Sent';
          btn.style.background = 'var(--success)';
          btn.style.color = '#fff';
        } catch (e) {
          showToast(`Notification error: ${e.message}`, 'error');
          btn.disabled = false;
          btn.innerHTML = '📲 SMS';
        }
      });
    });
  }
};
