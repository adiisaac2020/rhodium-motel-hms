const assert = require('assert');
const db = require('../database/db');
const { seed } = require('../database/seeder');
const reservationsService = require('../modules/reservations/reservations.service');
const roomsService = require('../modules/rooms/rooms.service');

// Ensure fresh database state
seed(true);

const adminUser = db.findOne('users', u => u.role === 'admin');
const testGuest = db.findOne('guests', g => g.full_name === 'Grace Nakato');
const availableRoom = db.findOne('rooms', r => r.room_number === 'R07');

module.exports = {
  name: 'Reservations Workflow & Overlap Prevention',
  tests: [
    {
      description: 'Successfully creates a valid reservation with agreed rate locked in',
      fn: () => {
        const checkIn = '2026-10-15';
        const checkOut = '2026-10-17'; // 2 nights
        const originalRoomPrice = availableRoom.current_price;

        const res = reservationsService.createReservation(
          {
            guest_id: testGuest.id,
            room_id: availableRoom.id,
            check_in_date: checkIn,
            check_out_date: checkOut,
            occupancy_count: 2,
            notes: 'Test booking'
          },
          adminUser
        );

        assert.strictEqual(res.nights, 2);
        assert.strictEqual(res.agreed_room_rate, originalRoomPrice);
        assert.strictEqual(res.status, 'Confirmed');
        assert.strictEqual(res.occupancy_count, 2);
      }
    },
    {
      description: 'Rejects overlapping reservation for the same room during booked interval',
      fn: () => {
        // Attempting to book room 201 during overlapping dates (2026-10-16 to 2026-10-18)
        assert.throws(
          () => {
            reservationsService.createReservation(
              {
                guest_id: testGuest.id,
                room_id: availableRoom.id,
                check_in_date: '2026-10-16',
                check_out_date: '2026-10-18',
                occupancy_count: 1
              },
              adminUser
            );
          },
          err => {
            return err.code === 'ROOM_ALREADY_RESERVED';
          }
        );
      }
    },
    {
      description: 'Rejects reservation exceeding maximum occupancy of 2 guests',
      fn: () => {
        assert.throws(
          () => {
            reservationsService.createReservation(
              {
                guest_id: testGuest.id,
                room_id: availableRoom.id,
                check_in_date: '2026-10-25',
                check_out_date: '2026-10-26',
                occupancy_count: 3 // Exceeds 2
              },
              adminUser
            );
          },
          err => {
            return err.code === 'INVALID_OCCUPANCY';
          }
        );
      }
    },
    {
      description: 'Rejects reservation when check-out date is not after check-in date',
      fn: () => {
        assert.throws(
          () => {
            reservationsService.createReservation(
              {
                guest_id: testGuest.id,
                room_id: availableRoom.id,
                check_in_date: '2026-10-25',
                check_out_date: '2026-10-24', // Prior to check-in
                occupancy_count: 1
              },
              adminUser
            );
          },
          err => {
            return err.code === 'INVALID_DATE_RANGE';
          }
        );
      }
    },
    {
      description: 'Allows non-overlapping reservation for the same room on different dates',
      fn: () => {
        // Booking room 201 strictly after the first booking (2026-10-18 to 2026-10-20)
        const res = reservationsService.createReservation(
          {
            guest_id: testGuest.id,
            room_id: availableRoom.id,
            check_in_date: '2026-10-18',
            check_out_date: '2026-10-20',
            occupancy_count: 1
          },
          adminUser
        );

        assert.strictEqual(res.nights, 2);
        assert.strictEqual(res.status, 'Confirmed');
      }
    }
  ]
};
