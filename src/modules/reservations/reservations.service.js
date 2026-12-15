const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const roomsService = require('../rooms/rooms.service');
const guestsService = require('../guests/guests.service');
const notificationsService = require('../notifications/notifications.service');
const config = require('../../config');
const { AppError } = require('../../middleware/errorHandler');

class ReservationsService {
  getAllReservations(filters = {}) {
    const { status, room_id, guest_id, check_in_from, check_in_to, search } = filters;

    let reservations = db.find('reservations', res => {
      if (status && res.status !== status) return false;
      if (room_id && res.room_id !== room_id) return false;
      if (guest_id && res.guest_id !== guest_id) return false;
      if (check_in_from && res.check_in_date < check_in_from) return false;
      if (check_in_to && res.check_in_date > check_in_to) return false;
      return true;
    });

    // Populate guest and room info
    reservations = reservations.map(res => {
      let guest = res.guest_id ? db.findById('guests', res.guest_id) : null;
      if (!guest && res.guest_id) {
        guest = db.findOne('guests', g => g.id === res.guest_id);
      }
      const room = res.room_id ? db.findById('rooms', res.room_id) : null;
      return {
        ...res,
        guest_name: guest ? guest.full_name : (res.guest_name || 'Registered Guest'),
        guest_phone: guest ? guest.phone : (res.guest_phone || ''),
        room_number: room ? room.room_number : 'N/A'
      };
    });

    if (search) {
      const q = search.toLowerCase();
      reservations = reservations.filter(res =>
        res.reservation_code.toLowerCase().includes(q) ||
        res.guest_name.toLowerCase().includes(q) ||
        res.guest_phone.includes(q) ||
        res.room_number.includes(q)
      );
    }

    return reservations.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getReservationById(id) {
    const res = db.findById('reservations', id);
    if (!res) throw new AppError('Reservation not found.', 404, 'RESERVATION_NOT_FOUND');

    const guest = db.findById('guests', res.guest_id);
    const room = db.findById('rooms', res.room_id);
    const stay = db.findOne('stays', s => s.reservation_id === id);

    return {
      ...res,
      guest,
      room,
      stay
    };
  }

  createReservation(reservationData, currentUser, { ipAddress, userAgent } = {}) {
    const {
      guest_id,
      new_guest,
      room_id,
      check_in_date,
      check_out_date,
      occupancy_count = 1,
      deposit_amount = 0,
      discount_amount = 0,
      notes = ''
    } = reservationData;

    // 1. Resolve or create guest
    let guest;
    if (guest_id) {
      guest = db.findById('guests', guest_id);
      if (!guest) throw new AppError('Selected guest does not exist.', 404, 'GUEST_NOT_FOUND');
    } else if (new_guest && new_guest.full_name) {
      guest = guestsService.createGuest(new_guest, currentUser, { ipAddress, userAgent });
    } else {
      throw new AppError('Either an existing guest must be selected or new guest registration details (full name and phone) provided.', 400, 'VALIDATION_ERROR');
    }

    if (!room_id || !check_in_date || !check_out_date) {
      throw new AppError('Room, check-in date, and check-out date are required.', 400, 'VALIDATION_ERROR');
    }

    // 2. Validate Occupancy (Rule: 1 Bed, Max 2 guests)
    const occupants = parseInt(occupancy_count, 10);
    if (isNaN(occupants) || occupants < 1 || occupants > 2) {
      throw new AppError('Occupancy must be 1 or 2 guests per room (hotel standard rule).', 400, 'INVALID_OCCUPANCY');
    }

    // 3. Validate Room exists
    const room = db.findById('rooms', room_id);
    if (!room) throw new AppError('Selected room does not exist.', 404, 'ROOM_NOT_FOUND');
    if (!room.is_active) throw new AppError('Cannot reserve an inactive room.', 400, 'INACTIVE_ROOM');
    if (room.status === 'Maintenance' || room.status === 'Out of Order') {
      throw new AppError(`Room ${room.room_number} is currently under '${room.status}' and cannot be reserved.`, 400, 'ROOM_UNAVAILABLE');
    }

    // 5. Validate Date Interval
    const checkIn = new Date(check_in_date);
    const checkOut = new Date(check_out_date);

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      throw new AppError('Invalid check-in or check-out date format.', 400, 'INVALID_DATE');
    }

    if (checkOut <= checkIn) {
      throw new AppError('Check-out date must be strictly after check-in date.', 400, 'INVALID_DATE_RANGE');
    }

    // Calculate number of nights
    const diffTime = Math.abs(checkOut - checkIn);
    const nights = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (nights < 1) {
      throw new AppError('Reservation must be for at least one night.', 400, 'INVALID_NIGHTS');
    }

    // 6. Check Overlapping Reservations for this Room
    const existingReservations = db.find('reservations', r =>
      r.room_id === room_id && (r.status === 'Confirmed' || r.status === 'Checked In')
    );

    const hasOverlap = existingReservations.some(r => {
      const rCheckIn = new Date(r.check_in_date);
      const rCheckOut = new Date(r.check_out_date);
      return checkIn < rCheckOut && rCheckIn < checkOut;
    });

    if (hasOverlap) {
      throw new AppError(`Room ${room.room_number} already has a confirmed or active reservation during these dates.`, 409, 'ROOM_ALREADY_RESERVED');
    }

    // 7. Lock in Room Rate (CRITICAL: Rate copied from room's current rate at time of reservation)
    const agreedRoomRate = parseFloat(room.current_price);
    const grossTotal = agreedRoomRate * nights;
    const discount = Math.max(0, parseFloat(discount_amount) || 0);
    const netTaxable = Math.max(0, grossTotal - discount);
    const taxRatePercent = config.hotel.taxRate; // e.g. 18.0%
    const tax = Math.round((netTaxable * (taxRatePercent / 100)) * 100) / 100;
    const totalAmount = netTaxable + tax;
    const deposit = Math.max(0, parseFloat(deposit_amount) || 0);

    return db.transaction(() => {
      const count = db.count('reservations') + 1;
      const reservationCode = db.generateCode('RES', count, 4);

      const reservation = db.insert('reservations', {
        reservation_code: reservationCode,
        guest_id: guest.id,
        room_id,
        occupancy_count: occupants,
        check_in_date,
        check_out_date,
        nights,
        agreed_room_rate: agreedRoomRate,
        deposit_amount: deposit,
        discount_amount: discount,
        tax_amount: tax,
        total_amount: totalAmount,
        status: 'Confirmed',
        notes: notes || '',
        created_by_user_id: currentUser.id
      });

      // If room is currently Available, mark it Reserved
      if (room.status === 'Available') {
        db.update('rooms', room.id, { status: 'Reserved' });
        db.insert('room_status_history', {
          room_id: room.id,
          previous_status: 'Available',
          new_status: 'Reserved',
          changed_by_user_id: currentUser.id,
          changed_by_name: currentUser.name,
          notes: `Reservation ${reservationCode} confirmed for ${guest.full_name}`
        });
      }

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'RESERVATION_CREATED',
        entity: 'reservations',
        entityId: reservation.id,
        newValue: {
          code: reservationCode,
          room: room.room_number,
          guest: guest.full_name,
          nights,
          agreedRate: agreedRoomRate,
          total: totalAmount
        },
        ipAddress,
        userAgent
      });

      return {
        ...reservation,
        guest,
        room
      };
    });

    // Automatically dispatch booking confirmation SMS and Email to the guest
    try {
      if (guest && (guest.phone || guest.email)) {
        notificationsService.sendReservationConfirmation(result.id, currentUser);
      }
    } catch (err) {
      console.warn('[Notification Error: Reservation Confirmation]', err.message);
    }

    return result;
  }

  cancelReservation(id, reason, currentUser, { ipAddress, userAgent } = {}) {
    const res = this.getReservationById(id);

    if (res.status === 'Checked In' || res.status === 'Checked Out') {
      throw new AppError(`Cannot cancel a reservation that is already '${res.status}'.`, 400, 'INVALID_RESERVATION_STATUS');
    }

    if (res.status === 'Cancelled') {
      return res; // Already cancelled
    }

    return db.transaction(() => {
      const updated = db.update('reservations', id, {
        status: 'Cancelled',
        notes: res.notes ? `${res.notes} | Cancelled: ${reason}` : `Cancelled: ${reason}`
      });

      // If room is currently 'Reserved' and has no other active reservations, revert room to Available
      const room = db.findById('rooms', res.room_id);
      if (room && room.status === 'Reserved') {
        const otherActive = db.find('reservations', r =>
          r.room_id === room.id && r.id !== id && (r.status === 'Confirmed' || r.status === 'Checked In')
        );
        if (otherActive.length === 0) {
          db.update('rooms', room.id, { status: 'Available' });
          db.insert('room_status_history', {
            room_id: room.id,
            previous_status: 'Reserved',
            new_status: 'Available',
            changed_by_user_id: currentUser.id,
            changed_by_name: currentUser.name,
            notes: `Reservation ${res.reservation_code} cancelled`
          });
        }
      }

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'RESERVATION_CANCELLED',
        entity: 'reservations',
        entityId: id,
        oldValue: { status: res.status },
        newValue: { status: 'Cancelled', reason },
        ipAddress,
        userAgent
      });

      return updated;
    });
  }
}

module.exports = new ReservationsService();
