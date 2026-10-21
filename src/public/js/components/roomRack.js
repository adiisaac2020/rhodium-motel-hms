/**
 * Interactive 18-Room Rack Grid Component
 * Real-time operational matrix showing room status, occupant, and one-click actions
 */

const roomRackComponent = {
  async render(container, isMini = false) {
    if (!isMini) {
      container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading room matrix...</div>';
    }

    try {
      const [roomsRes, staysRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/frontoffice/stays')
      ]);

      const rooms = roomsRes.data;
      const activeStays = staysRes.data;

      // Group rooms by floor (Floor 1, Floor 2, Floor 3)
      const floors = {};
      rooms.forEach(r => {
        if (!floors[r.floor]) floors[r.floor] = [];
        floors[r.floor].push(r);
      });

      let html = '';

      if (!isMini) {
        html += `
          <div class="view-header">
            <div>
              <h2>Hotel Room Matrix & Rack (18 Rooms)</h2>
              <p style="color: var(--text-secondary); font-size: 13px;">Real-time room availability, occupancy, and housekeeping status</p>
            </div>
            <div class="view-actions">
              <button class="btn btn-primary" onclick="openWalkInModal()">+ Walk-In</button>
              <button class="btn btn-secondary" onclick="openReservationModal()">+ Reservation</button>
            </div>
          </div>

          <!-- Color Legend Bar -->
          <div style="display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; background: white; padding: 12px 18px; border-radius: var(--radius); border: 1px solid var(--border-color);">
            <span style="font-size: 12px; font-weight: 700; color: var(--text-secondary);">LEGEND:</span>
            <span class="room-status-badge badge-Available">Available</span>
            <span class="room-status-badge badge-Reserved">Reserved</span>
            <span class="room-status-badge badge-Occupied">Occupied</span>
            <span class="room-status-badge badge-Dirty">Dirty</span>
            <span class="room-status-badge badge-Cleaning">Cleaning</span>
            <span class="room-status-badge badge-Inspected">Inspected</span>
            <span class="room-status-badge badge-Maintenance">Maintenance</span>
          </div>
        `;
      }

      html += `<div class="room-matrix-container">`;

      Object.keys(floors).sort().forEach(floorNum => {
        const floorRooms = floors[floorNum];
        html += `
          <div class="floor-group">
            <div class="floor-title">
              <span>Floor ${floorNum}</span>
              <span class="floor-badge">${floorRooms.length} Rooms</span>
            </div>
            <div class="room-grid">
              ${floorRooms.map(room => {
                const stay = activeStays.find(s => s.room_id === room.id);
                const guestName = stay?.guest?.full_name;

                return `
                  <div class="room-card status-${room.status.replace(/\s+/g, '')}" data-room-id="${room.id}">
                    <div class="room-card-header">
                      <span class="room-number-display">#${room.room_number}</span>
                      <span class="room-status-badge badge-${room.status.replace(/\s+/g, '')}">${room.status}</span>
                    </div>

                    <div class="room-rate-tag">${state.formatMoney(room.current_price)} / night</div>
                    <div style="font-size: 11.5px; color: var(--text-secondary); margin-bottom: 4px;">1 Bed • Max 2 Guests</div>

                    ${guestName ? `
                      <div class="room-guest-info">
                        <span>👤</span>
                        <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"><strong>${guestName}</strong></span>
                      </div>
                    ` : ''}

                    <div class="room-actions">
                      ${this.renderCardQuickButtons(room, stay)}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      });

      html += `</div>`;
      container.innerHTML = html;
      this.attachEvents(container);
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Failed to load room matrix: ${err.message}</div>`;
    }
  },

  renderCardQuickButtons(room, stay) {
    if (room.status === 'Available') {
      return `
        <button class="btn btn-primary btn-sm btn-card-walkin" data-room-id="${room.id}" style="flex: 1;">Walk-In</button>
        <button class="btn btn-secondary btn-sm btn-card-details" data-room-id="${room.id}">Details</button>
      `;
    }
    if (room.status === 'Occupied' && stay) {
      return `
        <button class="btn btn-secondary btn-sm btn-card-folio" data-folio-id="${stay.folio?.id}" style="flex: 1;">Folio</button>
        <button class="btn btn-danger btn-sm btn-card-checkout" data-stay-id="${stay.id}">Check Out</button>
      `;
    }
    if (room.status === 'Dirty') {
      return `
        <button class="btn btn-secondary btn-sm btn-card-clean" data-room-id="${room.id}" style="flex: 1;">🧹 Start Cleaning</button>
      `;
    }
    if (room.status === 'Cleaning') {
      return `
        <button class="btn btn-secondary btn-sm btn-card-inspect" data-room-id="${room.id}" style="flex: 1;">🔍 Mark Inspected</button>
      `;
    }
    if (room.status === 'Inspected') {
      return `
        <button class="btn btn-success btn-sm btn-card-avail" data-room-id="${room.id}" style="flex: 1;">✓ Make Available</button>
      `;
    }
    return `
      <button class="btn btn-secondary btn-sm btn-card-details" data-room-id="${room.id}" style="flex: 1;">Room Details</button>
    `;
  },

  attachEvents(container) {
    // Click on card opens Room Details & Rate History modal
    container.querySelectorAll('.btn-card-details').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openRoomDetailsModal(btn.dataset.roomId);
      });
    });

    container.querySelectorAll('.btn-card-walkin').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openWalkInModal(btn.dataset.roomId);
      });
    });

    container.querySelectorAll('.btn-card-folio').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openFolioModal(btn.dataset.folioId);
      });
    });

    container.querySelectorAll('.btn-card-checkout').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCheckOutModal(btn.dataset.stayId);
      });
    });

    // Housekeeping quick transitions
    container.querySelectorAll('.btn-card-clean').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await api.patch(`/rooms/${btn.dataset.roomId}/status`, { status: 'Cleaning', notes: 'Housekeeper started' });
        showToast('Room marked as Cleaning', 'info');
        roomRackComponent.render(container);
      });
    });

    container.querySelectorAll('.btn-card-inspect').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await api.patch(`/rooms/${btn.dataset.roomId}/status`, { status: 'Inspected', notes: 'Supervisor inspected' });
        showToast('Room marked as Inspected', 'info');
        roomRackComponent.render(container);
      });
    });

    container.querySelectorAll('.btn-card-avail').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await api.patch(`/rooms/${btn.dataset.roomId}/status`, { status: 'Available', notes: 'Ready for guests' });
        showToast('Room marked as Available', 'success');
        roomRackComponent.render(container);
      });
    });
  }
};
