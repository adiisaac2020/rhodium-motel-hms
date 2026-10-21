const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const { AppError } = require('../../middleware/errorHandler');

const VALID_ROOM_STATUSES = [
  'Available',
  'Reserved',
  'Occupied',
  'Dirty',
  'Cleaning',
  'Inspected',
  'Out of Order',
  'Maintenance'
];

class RoomsService {
  getAllRooms(filters = {}) {
    const { status, floor, is_active } = filters;
    return db.find('rooms', room => {
      if (status && room.status !== status) return false;
      if (floor && room.floor !== parseInt(floor, 10)) return false;
      if (is_active !== undefined && String(room.is_active) !== String(is_active)) return false;
      return true;
    }).sort((a, b) => a.room_number.localeCompare(b.room_number, undefined, { numeric: true }));
  }

  getRoomById(id) {
    const room = db.findById('rooms', id);
    if (!room) throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
    return room;
  }

  getRoomByNumber(roomNumber) {
    return db.findOne('rooms', r => r.room_number === String(roomNumber));
  }

  getRoomRateHistory(roomId) {
    const history = db.find('room_rate_history', h => h.room_id === roomId);
    return history.sort((a, b) => new Date(b.effective_from) - new Date(a.effective_from));
  }

  getRoomStatusHistory(roomId) {
    const history = db.find('room_status_history', h => h.room_id === roomId);
    return history.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  createRoom(roomData, currentUser, { ipAddress, userAgent } = {}) {
    const { room_number, floor, current_price, description } = roomData;

    if (!room_number || !floor || !current_price) {
      throw new AppError('Room number, floor, and current price are required.', 400, 'VALIDATION_ERROR');
    }

    const price = parseFloat(current_price);
    if (isNaN(price) || price <= 0) {
      throw new AppError('Room price must be a valid positive number.', 400, 'INVALID_PRICE');
    }

    const existing = this.getRoomByNumber(room_number);
    if (existing) {
      throw new AppError(`Room number ${room_number} already exists.`, 409, 'ROOM_EXISTS');
    }

    return db.transaction(() => {
      const room = db.insert('rooms', {
        room_number: String(room_number),
        floor: parseInt(floor, 10),
        bed_count: 1, // System rule: 1 bed
        max_occupancy: 2, // System rule: max 2 occupants
        current_price: price,
        status: 'Available',
        description: description || '',
        is_active: true
      });

      // Record initial rate in pricing history
      db.insert('room_rate_history', {
        room_id: room.id,
        rate: price,
        effective_from: new Date().toISOString(),
        changed_by_user_id: currentUser.id,
        changed_by_name: currentUser.name,
        reason: 'Initial room creation rate'
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'ROOM_CREATED',
        entity: 'rooms',
        entityId: room.id,
        newValue: { room_number: room.room_number, floor: room.floor, price },
        ipAddress,
        userAgent
      });

      return room;
    });
  }

  updateRoomPrice(id, newRate, reason, currentUser, { ipAddress, userAgent } = {}) {
    const room = this.getRoomById(id);
    const rate = parseFloat(newRate);

    if (isNaN(rate) || rate <= 0) {
      throw new AppError('Room price must be a valid positive number.', 400, 'INVALID_PRICE');
    }

    if (room.current_price === rate) {
      return room; // No change
    }

    return db.transaction(() => {
      const oldRate = room.current_price;
      const updatedRoom = db.update('rooms', id, { current_price: rate });

      // Append to pricing history
      db.insert('room_rate_history', {
        room_id: id,
        rate,
        effective_from: new Date().toISOString(),
        changed_by_user_id: currentUser.id,
        changed_by_name: currentUser.name,
        reason: reason || 'Price adjustment'
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'ROOM_PRICE_CHANGED',
        entity: 'rooms',
        entityId: id,
        oldValue: { rate: oldRate },
        newValue: { rate, reason },
        ipAddress,
        userAgent
      });

      return updatedRoom;
    });
  }

  updateRoomStatus(id, newStatus, notes, currentUser, { ipAddress, userAgent } = {}) {
    const room = this.getRoomById(id);

    if (!VALID_ROOM_STATUSES.includes(newStatus)) {
      throw new AppError(`Invalid status '${newStatus}'. Allowed: ${VALID_ROOM_STATUSES.join(', ')}`, 400, 'INVALID_STATUS');
    }

    // Operational rule: If room is currently Occupied by an active stay, do not arbitrarily set to Available without check-out
    if (room.status === 'Occupied' && newStatus === 'Available') {
      const activeStay = db.findOne('stays', s => s.room_id === id && s.status === 'Active');
      if (activeStay) {
        throw new AppError('Cannot mark room as Available while an active guest stay is in progress. Please check out the guest first.', 400, 'ACTIVE_STAY_CONFLICT');
      }
    }

    return db.transaction(() => {
      const oldStatus = room.status;
      const updated = db.update('rooms', id, { status: newStatus });

      db.insert('room_status_history', {
        room_id: id,
        previous_status: oldStatus,
        new_status: newStatus,
        changed_by_user_id: currentUser.id,
        changed_by_name: currentUser.name,
        notes: notes || ''
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'ROOM_STATUS_CHANGED',
        entity: 'rooms',
        entityId: id,
        oldValue: { status: oldStatus },
        newValue: { status: newStatus, notes },
        ipAddress,
        userAgent
      });

      return updated;
    });
  }

  updateRoom(id, updates, currentUser, { ipAddress, userAgent } = {}) {
    const room = this.getRoomById(id);
    const safeUpdates = {};

    if (updates.description !== undefined) safeUpdates.description = updates.description;
    if (updates.floor !== undefined) safeUpdates.floor = parseInt(updates.floor, 10);
    if (updates.is_active !== undefined) safeUpdates.is_active = Boolean(updates.is_active);

    const updated = db.update('rooms', id, safeUpdates);

    // If rate was included in the update
    if (updates.current_price && parseFloat(updates.current_price) !== room.current_price) {
      this.updateRoomPrice(id, updates.current_price, updates.rate_change_reason, currentUser, { ipAddress, userAgent });
    }

    return this.getRoomById(id);
  }

  /**
   * Check room availability for a requested date range [checkInDate, checkOutDate)
   * A room is available if:
   * 1. It is active
   * 2. It is not in 'Maintenance' or 'Out of Order' status currently
   * 3. It has no overlapping Confirmed or Checked In reservations during the target range
   */
  getAvailableRoomsForDates(checkInDateStr, checkOutDateStr, excludeReservationId = null) {
    const checkIn = new Date(checkInDateStr);
    const checkOut = new Date(checkOutDateStr);

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      throw new AppError('Invalid check-in or check-out date format (expected YYYY-MM-DD).', 400, 'INVALID_DATE');
    }

    if (checkOut <= checkIn) {
      throw new AppError('Check-out date must be strictly after check-in date.', 400, 'INVALID_DATE_RANGE');
    }

    const activeRooms = db.find('rooms', r => r.is_active && r.status !== 'Maintenance' && r.status !== 'Out of Order');

    // Get all active / confirmed reservations
    const reservations = db.find('reservations', res => {
      if (res.id === excludeReservationId) return false;
      return res.status === 'Confirmed' || res.status === 'Checked In';
    });

    const availableRooms = activeRooms.filter(room => {
      // Check collision with any existing reservation for this room
      const hasConflict = reservations.some(res => {
        if (res.room_id !== room.id) return false;

        const resCheckIn = new Date(res.check_in_date);
        const resCheckOut = new Date(res.check_out_date);

        // Standard interval overlap: [A_start, A_end) overlaps [B_start, B_end) if A_start < B_end && B_start < A_end
        return checkIn < resCheckOut && resCheckIn < checkOut;
      });

      return !hasConflict;
    });

    return availableRooms.sort((a, b) => a.room_number.localeCompare(b.room_number, undefined, { numeric: true }));
  }
}

module.exports = new RoomsService();
