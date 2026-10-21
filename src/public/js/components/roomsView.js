/**
 * Rooms Configuration & Rate History Component
 */

const roomsViewComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading rooms configuration...</div>';

    try {
      const res = await api.get('/rooms');
      const rooms = res.data;

      const canManageRooms = state.hasPermission('rooms:create');

      const html = `
        <div class="view-header">
          <div>
            <h2>Rooms & Individual Pricing Management</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage 18 initial rooms, individual room pricing, and rate history logs</p>
          </div>
          <div class="view-actions">
            ${canManageRooms ? `<button class="btn btn-primary" onclick="openAddRoomModal()">+ Add New Room</button>` : ''}
          </div>
        </div>

        <div class="table-card">
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Room #</th>
                  <th>Floor</th>
                  <th>Beds / Max Guests</th>
                  <th>Current Price</th>
                  <th>Operational Status</th>
                  <th>Description</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rooms.map(r => `
                  <tr>
                    <td><strong>#${r.room_number}</strong></td>
                    <td>Floor ${r.floor}</td>
                    <td>${r.bed_count} Bed / ${r.max_occupancy} Guests</td>
                    <td><strong style="color: #1e3a8a;">${state.formatMoney(r.current_price)}</strong> / night</td>
                    <td><span class="room-status-badge badge-${r.status.replace(/\s+/g, '')}">${r.status}</span></td>
                    <td style="color: var(--text-secondary); font-size: 12.5px;">${r.description || '—'}</td>
                    <td>
                      <div style="display: flex; gap: 6px;">
                        <button class="btn btn-secondary btn-sm btn-rate-history" data-id="${r.id}" title="View Rate History">Rate History</button>
                        ${state.hasPermission('rooms:rate_change') ? `
                          <button class="btn btn-primary btn-sm btn-change-price" data-id="${r.id}" data-current="${r.current_price}">Adjust Price</button>
                        ` : ''}
                        <button class="btn btn-secondary btn-sm btn-room-status" data-id="${r.id}" data-status="${r.status}">Set Status</button>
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
    container.querySelectorAll('.btn-rate-history').forEach(btn => {
      btn.addEventListener('click', () => {
        openRateHistoryModal(btn.dataset.id);
      });
    });

    container.querySelectorAll('.btn-change-price').forEach(btn => {
      btn.addEventListener('click', () => {
        openUpdatePriceModal(btn.dataset.id, btn.dataset.current);
      });
    });

    container.querySelectorAll('.btn-room-status').forEach(btn => {
      btn.addEventListener('click', () => {
        openChangeStatusModal(btn.dataset.id, btn.dataset.status);
      });
    });
  }
};
