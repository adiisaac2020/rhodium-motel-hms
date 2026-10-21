const assert = require('assert');
const db = require('../database/db');
const frontOfficeService = require('../modules/frontoffice/frontoffice.service');
const billingService = require('../modules/billing/billing.service');
const reservationsService = require('../modules/reservations/reservations.service');

const receptionistUser = db.findOne('users', u => u.role === 'receptionist');
const testGuest = db.findOne('guests', g => g.full_name === 'Emmanuel Mukasa');

module.exports = {
  name: 'Front Office Check-In & Check-Out Lifecycle',
  tests: [
    {
      description: 'Check-in converts reservation to active stay, marks room Occupied, and creates open folio',
      fn: () => {
        const room = db.findOne('rooms', r => r.room_number === 'R10');
        assert.strictEqual(room.status, 'Available');

        // Create reservation
        const res = reservationsService.createReservation(
          {
            guest_id: testGuest.id,
            room_id: room.id,
            check_in_date: '2026-10-01',
            check_out_date: '2026-10-02', // 1 night
            occupancy_count: 1
          },
          receptionistUser
        );

        // Check in
        const checkInResult = frontOfficeService.checkInReservation(
          res.id,
          { occupancyCount: 1 },
          receptionistUser
        );

        assert.strictEqual(checkInResult.stay.status, 'Active');
        assert.strictEqual(checkInResult.room.status, 'Occupied');
        assert.strictEqual(checkInResult.folio.status, 'Open');
        assert.ok(checkInResult.folio.balance > 0);
      }
    },
    {
      description: 'Check-out refuses to close stay if outstanding folio balance is unsettled',
      fn: () => {
        const room = db.findOne('rooms', r => r.room_number === 'R10');
        const activeStay = db.findOne('stays', s => s.room_id === room.id && s.status === 'Active');
        assert.ok(activeStay, 'Active stay must exist');

        // Attempt checkout with unsettled balance
        assert.throws(
          () => {
            frontOfficeService.checkOutStay(activeStay.id, {}, receptionistUser);
          },
          err => {
            return err.code === 'UNSETTLED_FOLIO_BALANCE';
          }
        );
      }
    },
    {
      description: 'Check-out upon full payment marks stay Completed, room DIRTY, and generates invoice',
      fn: () => {
        const room = db.findOne('rooms', r => r.room_number === 'R10');
        const activeStay = db.findOne('stays', s => s.room_id === room.id && s.status === 'Active');
        const folio = db.findOne('folios', f => f.stay_id === activeStay.id);

        // Checkout with exact settlement payment
        const checkOutResult = frontOfficeService.checkOutStay(
          activeStay.id,
          {
            paymentAmount: folio.balance,
            paymentMethod: 'Cash',
            paymentRef: 'CSH-CHKOUT-R10'
          },
          receptionistUser
        );

        assert.strictEqual(checkOutResult.stay.status, 'Completed');
        assert.strictEqual(checkOutResult.folio.status, 'Closed');
        assert.strictEqual(checkOutResult.folio.balance, 0);

        // Crucial requirement: Room becomes DIRTY for housekeeping
        const updatedRoom = db.findById('rooms', room.id);
        assert.strictEqual(updatedRoom.status, 'Dirty');
        assert.ok(checkOutResult.invoice.invoice_number.startsWith('INV-'));
      }
    },
    {
      description: 'Processes Walk-In check-in smoothly in a single transaction',
      fn: () => {
        const room = db.findOne('rooms', r => r.room_number === 'R11');
        assert.strictEqual(room.status, 'Available');

        const walkInResult = frontOfficeService.processWalkIn(
          {
            guest_id: testGuest.id,
            room_id: room.id,
            nights: 1,
            occupancy_count: 1,
            deposit_amount: 50000,
            payment_method: 'Mobile Money',
            payment_ref: 'MM-WALKIN-999'
          },
          receptionistUser
        );

        assert.strictEqual(walkInResult.stay.status, 'Active');
        assert.strictEqual(walkInResult.room.status, 'Occupied');
        assert.strictEqual(walkInResult.folio.total_payments, 50000);
      }
    }
  ]
};
