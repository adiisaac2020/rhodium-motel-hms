/**
 * Housekeeping Operations Board Component
 * Workflow: Dirty -> Cleaning -> Inspected -> Available
 */

const housekeepingComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading housekeeping board...</div>';

    try {
      const res = await api.get('/rooms');
      const rooms = res.data;

      const dirtyRooms = rooms.filter(r => r.status === 'Dirty');
      const cleaningRooms = rooms.filter(r => r.status === 'Cleaning');
      const inspectedRooms = rooms.filter(r => r.status === 'Inspected');
      const maintenanceRooms = rooms.filter(r => r.status === 'Maintenance' || r.status === 'Out of Order');

      const html = `
        <div class="view-header">
          <div>
            <h2>Housekeeping Workflow Board</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage room cleaning cycle from check-out to inspection</p>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
          <!-- Dirty Column -->
          <div class="table-card" style="border-top: 4px solid var(--status-dirty);">
            <div style="padding: 12px 16px; background: #fff7ed; display: flex; justify-content: space-between; align-items: center;">
              <strong>Dirty Rooms (${dirtyRooms.length})</strong>
              <span class="room-status-badge badge-Dirty">Awaiting Clean</span>
            </div>
            <div style="padding: 12px;">
              ${dirtyRooms.length === 0 ? '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">No dirty rooms.</div>' : ''}
              ${dirtyRooms.map(r => `
                <div style="background: white; border: 1px solid var(--border-color); border-radius: var(--radius); padding: 12px; margin-bottom: 10px; box-shadow: var(--shadow-sm);">
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <strong>Room #${r.room_number}</strong>
                    <span style="font-size: 12px; color: var(--text-muted);">Floor ${r.floor}</span>
                  </div>
                  <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 10px;">${r.description || 'Vacated room'}</p>
                  <button class="btn btn-secondary btn-sm btn-hk-status" data-id="${r.id}" data-next="Cleaning" style="width: 100%;">
                    🧹 Start Cleaning
                  </button>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Cleaning Column -->
          <div class="table-card" style="border-top: 4px solid var(--status-cleaning);">
            <div style="padding: 12px 16px; background: #fefce8; display: flex; justify-content: space-between; align-items: center;">
              <strong>Cleaning in Progress (${cleaningRooms.length})</strong>
              <span class="room-status-badge badge-Cleaning">In Progress</span>
            </div>
            <div style="padding: 12px;">
              ${cleaningRooms.length === 0 ? '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">No active cleaning.</div>' : ''}
              ${cleaningRooms.map(r => `
                <div style="background: white; border: 1px solid var(--border-color); border-radius: var(--radius); padding: 12px; margin-bottom: 10px; box-shadow: var(--shadow-sm);">
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <strong>Room #${r.room_number}</strong>
                    <span style="font-size: 12px; color: var(--text-muted);">Floor ${r.floor}</span>
                  </div>
                  <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 10px;">Housekeeper cleaning linen & bath</p>
                  <button class="btn btn-secondary btn-sm btn-hk-status" data-id="${r.id}" data-next="Inspected" style="width: 100%;">
                    🔍 Mark Inspected
                  </button>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Inspected Column -->
          <div class="table-card" style="border-top: 4px solid var(--status-inspected);">
            <div style="padding: 12px 16px; background: #f0fdfa; display: flex; justify-content: space-between; align-items: center;">
              <strong>Inspected & Ready (${inspectedRooms.length})</strong>
              <span class="room-status-badge badge-Inspected">Passed</span>
            </div>
            <div style="padding: 12px;">
              ${inspectedRooms.length === 0 ? '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">No inspected rooms.</div>' : ''}
              ${inspectedRooms.map(r => `
                <div style="background: white; border: 1px solid var(--border-color); border-radius: var(--radius); padding: 12px; margin-bottom: 10px; box-shadow: var(--shadow-sm);">
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <strong>Room #${r.room_number}</strong>
                    <span style="font-size: 12px; color: var(--text-muted);">Floor ${r.floor}</span>
                  </div>
                  <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 10px;">Supervisor approved ready</p>
                  <button class="btn btn-success btn-sm btn-hk-status" data-id="${r.id}" data-next="Available" style="width: 100%;">
                    ✓ Move to Available Inventory
                  </button>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Maintenance Column -->
          <div class="table-card" style="border-top: 4px solid var(--status-maintenance);">
            <div style="padding: 12px 16px; background: #fef2f2; display: flex; justify-content: space-between; align-items: center;">
              <strong>Maintenance (${maintenanceRooms.length})</strong>
              <span class="room-status-badge badge-Maintenance">Offline</span>
            </div>
            <div style="padding: 12px;">
              ${maintenanceRooms.length === 0 ? '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">No maintenance issues.</div>' : ''}
              ${maintenanceRooms.map(r => `
                <div style="background: white; border: 1px solid var(--border-color); border-radius: var(--radius); padding: 12px; margin-bottom: 10px; box-shadow: var(--shadow-sm);">
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <strong>Room #${r.room_number}</strong>
                    <span style="font-size: 12px; color: var(--text-muted);">Floor ${r.floor}</span>
                  </div>
                  <p style="font-size: 12px; color: var(--danger); margin-bottom: 10px;">Under repair / maintenance</p>
                  <button class="btn btn-secondary btn-sm btn-hk-status" data-id="${r.id}" data-next="Dirty" style="width: 100%;">
                    Mark Repaired (Needs Clean)
                  </button>
                </div>
              `).join('')}
            </div>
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
    container.querySelectorAll('.btn-hk-status').forEach(btn => {
      btn.addEventListener('click', async () => {
        const roomId = btn.dataset.id;
        const nextStatus = btn.dataset.next;
        try {
          await api.patch(`/rooms/${roomId}/status`, {
            status: nextStatus,
            notes: `Progressed in Housekeeping board to ${nextStatus}`
          });
          showToast(`Room updated to ${nextStatus}`, 'success');
          housekeepingComponent.render(container);
        } catch (err) {
          // Handled by api error toast
        }
      });
    });
  }
};
