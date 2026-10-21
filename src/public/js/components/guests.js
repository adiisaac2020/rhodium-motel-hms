/**
 * Guest Directory & Profile Management Component
 */

const guestsComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading guest directory...</div>';

    try {
      const res = await api.get('/guests');
      const guests = res.data.guests || [];

      const html = `
        <div class="view-header">
          <div>
            <h2>Guest Directory & Profiles</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage guest records, history, and duplicate detection</p>
          </div>
          <div class="view-actions">
            <button class="btn btn-primary" onclick="openNewGuestModal()">+ Register New Guest</button>
          </div>
        </div>

        <div style="margin-bottom: 20px;">
          <input type="text" id="guest-search-input" class="form-control" placeholder="Search guests by name, phone, or identification number..." style="max-width: 450px;">
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table id="guests-table">
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Phone Number</th>
                  <th>Email</th>
                  <th>ID / Passport</th>
                  <th>Nationality</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${guests.length === 0 ? '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No guests registered yet.</td></tr>' : ''}
                ${guests.map(g => `
                  <tr>
                    <td><strong>${g.full_name}</strong></td>
                    <td>${g.phone}</td>
                    <td>${g.email || '—'}</td>
                    <td>${g.id_type}: ${g.id_number || '—'}</td>
                    <td>${g.nationality || 'Ugandan'}</td>
                    <td>
                      <button class="btn btn-secondary btn-sm btn-guest-profile" data-id="${g.id}">View History & Profile</button>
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
    const searchInput = container.querySelector('#guest-search-input');
    const tableRows = container.querySelectorAll('#guests-table tbody tr');

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const q = searchInput.value.toLowerCase();
        tableRows.forEach(row => {
          row.style.display = !q || row.textContent.toLowerCase().includes(q) ? '' : 'none';
        });
      });
    }

    container.querySelectorAll('.btn-guest-profile').forEach(btn => {
      btn.addEventListener('click', () => {
        openGuestProfileModal(btn.dataset.id);
      });
    });
  }
};
