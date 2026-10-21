const db = require('../../database/db');
const config = require('../../config');
const auditService = require('../audit/audit.service');
const roomsService = require('../rooms/rooms.service');
const reservationsService = require('../reservations/reservations.service');
const guestsService = require('../guests/guests.service');
const { AppError } = require('../../middleware/errorHandler');

class FrontOfficeService {
  /**
   * Check in an existing reservation
   */
  checkInReservation(reservationId, { occupancyCount, depositAmount, paymentMethod, paymentRef, notes } = {}, currentUser, { ipAddress, userAgent } = {}) {
    const reservation = db.findById('reservations', reservationId);
    if (!reservation) throw new AppError('Reservation not found.', 404, 'RESERVATION_NOT_FOUND');

    if (reservation.status === 'Checked In') {
      throw new AppError('Guest is already checked in for this reservation.', 400, 'ALREADY_CHECKED_IN');
    }
    if (reservation.status === 'Checked Out' || reservation.status === 'Cancelled') {
      throw new AppError(`Cannot check in a reservation with status '${reservation.status}'.`, 400, 'INVALID_RESERVATION_STATUS');
    }

    const room = db.findById('rooms', reservation.room_id);
    if (!room) throw new AppError('Assigned room not found.', 404, 'ROOM_NOT_FOUND');

    // Operational rule: Cannot assign or check in to Dirty, Maintenance, or Out of Order room
    if (room.status === 'Dirty' || room.status === 'Cleaning') {
      throw new AppError(`Room ${room.room_number} is currently '${room.status}'. Please have housekeeping clean and inspect it before check-in.`, 400, 'ROOM_NOT_READY');
    }
    if (room.status === 'Maintenance' || room.status === 'Out of Order') {
      throw new AppError(`Room ${room.room_number} is under ${room.status} and cannot receive guests.`, 400, 'ROOM_UNAVAILABLE');
    }
    if (room.status === 'Occupied') {
      throw new AppError(`Room ${room.room_number} is currently occupied by another guest.`, 400, 'ROOM_ALREADY_OCCUPIED');
    }

    const occupants = occupancyCount ? parseInt(occupancyCount, 10) : reservation.occupancy_count;
    if (occupants < 1 || occupants > 2) {
      throw new AppError('Occupancy must be 1 or 2 guests (1 bed hotel constraint).', 400, 'INVALID_OCCUPANCY');
    }

    const guest = db.findById('guests', reservation.guest_id);

    return db.transaction(() => {
      // 1. Update Reservation status
      db.update('reservations', reservation.id, {
        status: 'Checked In',
        occupancy_count: occupants
      });

      // 2. Mark Room as Occupied
      const oldRoomStatus = room.status;
      db.update('rooms', room.id, { status: 'Occupied' });
      db.insert('room_status_history', {
        room_id: room.id,
        previous_status: oldRoomStatus,
        new_status: 'Occupied',
        changed_by_user_id: currentUser.id,
        changed_by_name: currentUser.name,
        notes: `Checked in guest ${guest.full_name} under reservation ${reservation.reservation_code}`
      });

      // 3. Create Stay record
      const stayCount = db.count('stays') + 1;
      const stayCode = db.generateCode('STY', stayCount, 4);
      const stay = db.insert('stays', {
        stay_code: stayCode,
        reservation_id: reservation.id,
        guest_id: guest.id,
        room_id: room.id,
        occupancy_count: occupants,
        check_in_time: new Date().toISOString(),
        expected_check_out_time: new Date(reservation.check_out_date + 'T11:00:00Z').toISOString(),
        status: 'Active',
        checked_in_by_user_id: currentUser.id
      });

      // 4. Create Guest Folio
      const folioCount = db.count('folios') + 1;
      const folioNumber = db.generateCode('FOL', folioCount, 4);

      // Calculate room charges
      const totalRoomCharges = reservation.agreed_room_rate * reservation.nights;
      const totalTaxes = reservation.tax_amount || 0;
      const grossCharges = totalRoomCharges + totalTaxes;

      let totalPayments = 0;

      const folio = db.insert('folios', {
        folio_number: folioNumber,
        stay_id: stay.id,
        guest_id: guest.id,
        status: 'Open',
        total_charges: grossCharges,
        total_payments: 0,
        total_credits: 0,
        balance: grossCharges
      });

      // Post Room Charge items to Folio
      for (let i = 1; i <= reservation.nights; i++) {
        db.insert('folio_items', {
          folio_id: folio.id,
          category: 'Room',
          description: `Room Charge - Room ${room.room_number} (Night ${i} of ${reservation.nights})`,
          quantity: 1,
          unit_price: reservation.agreed_room_rate,
          total_amount: reservation.agreed_room_rate,
          posted_by_user_id: currentUser.id
        });
      }

      // If tax was calculated
      if (totalTaxes > 0) {
        db.insert('folio_items', {
          folio_id: folio.id,
          category: 'Tax',
          description: `VAT (18%) on accommodation`,
          quantity: 1,
          unit_price: totalTaxes,
          total_amount: totalTaxes,
          posted_by_user_id: currentUser.id
        });
      }

      // Handle deposit payment if provided at check-in or carried from reservation
      const effectiveDeposit = depositAmount !== undefined ? parseFloat(depositAmount) : parseFloat(reservation.deposit_amount || 0);

      if (effectiveDeposit > 0) {
        const payCount = db.count('payments') + 1;
        const paymentNumber = db.generateCode('PAY', payCount, 4);

        db.insert('payments', {
          payment_number: paymentNumber,
          folio_id: folio.id,
          guest_id: guest.id,
          amount: effectiveDeposit,
          payment_method: paymentMethod || 'Cash',
          reference_number: paymentRef || `DEP-${reservation.reservation_code}`,
          status: 'Completed',
          received_by_user_id: currentUser.id,
          notes: notes || 'Check-in deposit'
        });

        totalPayments += effectiveDeposit;
        const newBalance = grossCharges - totalPayments;
        db.update('folios', folio.id, {
          total_payments: totalPayments,
          balance: newBalance
        });
      }

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'GUEST_CHECKED_IN',
        entity: 'stays',
        entityId: stay.id,
        newValue: {
          stay_code: stayCode,
          folio_number: folioNumber,
          guest: guest.full_name,
          room: room.room_number,
          deposit: effectiveDeposit
        },
        ipAddress,
        userAgent
      });

      return {
        stay,
        folio: db.findById('folios', folio.id),
        reservation: db.findById('reservations', reservation.id),
        room: db.findById('rooms', room.id),
        guest
      };
    });
  }

  /**
   * Complete Walk-in guest check-in workflow
   */
  processWalkIn({
    guest_id,
    new_guest,
    room_id,
    nights = 1,
    check_out_date,
    occupancy_count = 1,
    deposit_amount = 0,
    payment_method = 'Cash',
    payment_ref = '',
    notes = ''
  }, currentUser, { ipAddress, userAgent } = {}) {
    return db.transaction(() => {
      // 1. Resolve or create guest
      let guest;
      if (guest_id) {
        guest = db.findById('guests', guest_id);
        if (!guest) throw new AppError('Selected guest not found.', 404, 'GUEST_NOT_FOUND');
      } else if (new_guest) {
        guest = guestsService.createGuest(new_guest, currentUser, { ipAddress, userAgent });
      } else {
        throw new AppError('Either existing guest_id or new_guest details must be provided.', 400, 'VALIDATION_ERROR');
      }

      // 2. Resolve room and availability
      const room = db.findById('rooms', room_id);
      if (!room) throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
      if (!room.is_active) throw new AppError('Cannot assign an inactive room.', 400, 'INACTIVE_ROOM');
      if (room.status !== 'Available' && room.status !== 'Inspected') {
        throw new AppError(`Room ${room.room_number} is currently '${room.status}' and cannot receive walk-in guests.`, 400, 'ROOM_NOT_READY');
      }

      // 3. Resolve dates
      const today = new Date();
      const checkInDateStr = today.toISOString().split('T')[0];
      let checkOutDateStr = check_out_date;

      if (!checkOutDateStr) {
        const outDate = new Date(today);
        outDate.setDate(outDate.getDate() + parseInt(nights, 10));
        checkOutDateStr = outDate.toISOString().split('T')[0];
      }

      // Verify no collisions
      const availableRooms = roomsService.getAvailableRoomsForDates(checkInDateStr, checkOutDateStr);
      const isAvailable = availableRooms.some(r => r.id === room.id);
      if (!isAvailable) {
        throw new AppError(`Room ${room.room_number} is not available for the requested stay duration.`, 409, 'ROOM_UNAVAILABLE');
      }

      // 4. Create Reservation record (Status: Confirmed -> Checked In immediately)
      const resCount = db.count('reservations') + 1;
      const resCode = db.generateCode('RES', resCount, 4);
      const stayNights = Math.max(1, parseInt(nights, 10));
      const agreedRate = parseFloat(room.current_price);
      const gross = agreedRate * stayNights;
      const tax = Math.round((gross * 0.18) * 100) / 100;
      const totalAmount = gross + tax;

      const reservation = db.insert('reservations', {
        reservation_code: resCode,
        guest_id: guest.id,
        room_id: room.id,
        occupancy_count: parseInt(occupancy_count, 10) || 1,
        check_in_date: checkInDateStr,
        check_out_date: checkOutDateStr,
        nights: stayNights,
        agreed_room_rate: agreedRate,
        deposit_amount: parseFloat(deposit_amount) || 0,
        discount_amount: 0,
        tax_amount: tax,
        total_amount: totalAmount,
        status: 'Confirmed',
        notes: notes ? `Walk-in: ${notes}` : 'Walk-in guest registration',
        created_by_user_id: currentUser.id
      });

      // 5. Run standard check-in
      return this.checkInReservation(
        reservation.id,
        {
          occupancyCount: occupancy_count,
          depositAmount: deposit_amount,
          paymentMethod: payment_method,
          paymentRef: payment_ref,
          notes: 'Walk-in initial deposit'
        },
        currentUser,
        { ipAddress, userAgent }
      );
    });
  }

  /**
   * Complete guest check-out workflow
   * Enforces zero outstanding balance or authorized override
   * Marks room as DIRTY for housekeeping
   */
  checkOutStay(stayId, { paymentAmount, paymentMethod, paymentRef, overrideReason } = {}, currentUser, { ipAddress, userAgent } = {}) {
    const stay = db.findById('stays', stayId);
    if (!stay) throw new AppError('Stay record not found.', 404, 'STAY_NOT_FOUND');

    if (stay.status === 'Completed') {
      throw new AppError('This guest stay has already been checked out.', 400, 'ALREADY_CHECKED_OUT');
    }

    const folio = db.findOne('folios', f => f.stay_id === stayId);
    if (!folio) throw new AppError('Folio record missing for this stay.', 404, 'FOLIO_NOT_FOUND');

    const guest = db.findById('guests', stay.guest_id);
    const room = db.findById('rooms', stay.room_id);

    return db.transaction(() => {
      let currentBalance = folio.balance;

      // If a payment was submitted at checkout
      if (paymentAmount && parseFloat(paymentAmount) > 0) {
        const payAmount = parseFloat(paymentAmount);
        const payCount = db.count('payments') + 1;
        const paymentNumber = db.generateCode('PAY', payCount, 4);

        db.insert('payments', {
          payment_number: paymentNumber,
          folio_id: folio.id,
          guest_id: guest.id,
          amount: payAmount,
          payment_method: paymentMethod || 'Cash',
          reference_number: paymentRef || `CHKOUT-${stay.stay_code}`,
          status: 'Completed',
          received_by_user_id: currentUser.id,
          notes: 'Final settlement at checkout'
        });

        const newTotalPayments = folio.total_payments + payAmount;
        currentBalance = folio.total_charges - newTotalPayments - folio.total_credits;

        db.update('folios', folio.id, {
          total_payments: newTotalPayments,
          balance: currentBalance
        });
      }

      // Check balance rule: Must be 0 or authorized override
      if (currentBalance > 0.01) {
        // Only managers or admins can override an unsettled checkout balance
        const canOverride = currentUser.role === 'admin' || currentUser.role === 'manager';
        if (!overrideReason || !canOverride) {
          throw new AppError(
            `Cannot check out with outstanding balance of ${config.hotel.currency} ${currentBalance.toLocaleString()}. Please settle payment or require Manager balance override.`,
            400,
            'UNSETTLED_FOLIO_BALANCE'
          );
        }
      }

      // 1. Close Stay
      const updatedStay = db.update('stays', stay.id, {
        status: 'Completed',
        actual_check_out_time: new Date().toISOString(),
        checked_out_by_user_id: currentUser.id
      });

      // 2. Close Folio
      db.update('folios', folio.id, {
        status: 'Closed'
      });

      // 3. Update Reservation to Checked Out
      if (stay.reservation_id) {
        db.update('reservations', stay.reservation_id, {
          status: 'Checked Out'
        });
      }

      // 4. CRITICAL OPERATIONAL RULE: Room status transitions to 'Dirty'
      db.update('rooms', room.id, { status: 'Dirty' });
      db.insert('room_status_history', {
        room_id: room.id,
        previous_status: 'Occupied',
        new_status: 'Dirty',
        changed_by_user_id: currentUser.id,
        changed_by_name: currentUser.name,
        notes: `Guest ${guest.full_name} checked out. Room marked Dirty for housekeeping.`
      });

      // 5. Generate Official Final Invoice
      const invoiceCount = db.count('invoices') + 1;
      const invoiceNumber = db.generateCode('INV', invoiceCount, 4);

      const invoice = db.insert('invoices', {
        invoice_number: invoiceNumber,
        stay_id: stay.id,
        folio_id: folio.id,
        guest_id: guest.id,
        issue_date: new Date().toISOString().split('T')[0],
        subtotal: folio.total_charges,
        discount: folio.total_credits,
        tax: 0,
        total: folio.total_charges - folio.total_credits,
        paid_amount: folio.total_payments + (paymentAmount ? parseFloat(paymentAmount) : 0),
        balance: Math.max(0, currentBalance),
        status: currentBalance <= 0.01 ? 'Paid' : 'Partially Paid',
        created_by_user_id: currentUser.id
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'GUEST_CHECKED_OUT',
        entity: 'stays',
        entityId: stay.id,
        newValue: {
          stay_code: stay.stay_code,
          room: room.room_number,
          guest: guest.full_name,
          invoice_number: invoiceNumber,
          room_new_status: 'Dirty',
          settled_balance: currentBalance
        },
        ipAddress,
        userAgent
      });

      return {
        stay: updatedStay,
        room: db.findById('rooms', room.id),
        folio: db.findById('folios', folio.id),
        invoice
      };
    });
  }

  /**
   * Retrieve active stays with guest and room info
   */
  getActiveStays() {
    const stays = db.find('stays', s => s.status === 'Active');
    return stays.map(s => {
      const guest = db.findById('guests', s.guest_id);
      const room = db.findById('rooms', s.room_id);
      const folio = db.findOne('folios', f => f.stay_id === s.id);
      return {
        ...s,
        guest,
        room,
        folio
      };
    });
  }
}

module.exports = new FrontOfficeService();
