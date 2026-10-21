/**
 * Guest Folios, Itemized Billing, and Cashier Settlement Component
 */

const foliosComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading guest folios...</div>';

    try {
      const res = await api.get('/billing/folios');
      const folios = res.data;

      const html = `
        <div class="view-header">
          <div>
            <h2>Guest Folios & Billing Ledgers</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage guest room charges, restaurant bills, payments, and balances</p>
          </div>
        </div>

        <!-- Filter Bar -->
        <div style="display: flex; gap: 12px; margin-bottom: 20px;">
          <input type="text" id="folio-search-input" class="form-control" placeholder="Search by folio number, guest, or room..." style="max-width: 320px;">
          <select id="folio-status-filter" class="form-control" style="max-width: 180px;">
            <option value="">All Folios</option>
            <option value="Open" selected>Open (Active Stays)</option>
            <option value="Closed">Closed (Settled)</option>
          </select>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table id="folios-table">
              <thead>
                <tr>
                  <th>Folio #</th>
                  <th>Guest</th>
                  <th>Room</th>
                  <th>Total Charges</th>
                  <th>Payments Made</th>
                  <th>Credits/Discounts</th>
                  <th>Outstanding Balance</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${folios.length === 0 ? '<tr><td colspan="9" style="text-align: center; color: var(--text-muted);">No folios found.</td></tr>' : ''}
                ${folios.map(f => `
                  <tr data-status="${f.status}">
                    <td><strong>${f.folio_number}</strong></td>
                    <td>${f.guest_name}</td>
                    <td>Room ${f.room_number}</td>
                    <td>${state.formatMoney(f.total_charges)}</td>
                    <td style="color: var(--success); font-weight: 600;">${state.formatMoney(f.total_payments)}</td>
                    <td style="color: var(--warning);">${state.formatMoney(f.total_credits)}</td>
                    <td style="font-size: 14.5px; font-weight: 800; color: ${f.balance > 0.01 ? 'var(--danger)' : 'var(--success)'};">
                      ${state.formatMoney(f.balance)}
                    </td>
                    <td>
                      <span class="room-status-badge ${f.status === 'Open' ? 'badge-Occupied' : 'badge-Available'}">
                        ${f.status}
                      </span>
                    </td>
                    <td>
                      <button class="btn btn-primary btn-sm btn-open-folio" data-id="${f.id}">Open Folio & Charges</button>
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
    const searchInput = container.querySelector('#folio-search-input');
    const statusFilter = container.querySelector('#folio-status-filter');
    const tableRows = container.querySelectorAll('#folios-table tbody tr');

    function applyFilter() {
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

    if (searchInput) searchInput.addEventListener('input', applyFilter);
    if (statusFilter) statusFilter.addEventListener('change', applyFilter);

    // Initial filter execution to default to Open folios
    applyFilter();

    container.querySelectorAll('.btn-open-folio').forEach(btn => {
      btn.addEventListener('click', () => {
        openFolioModal(btn.dataset.id);
      });
    });
  }
};
