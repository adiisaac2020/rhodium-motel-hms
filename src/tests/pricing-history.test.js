const assert = require('assert');
const db = require('../database/db');
const roomsService = require('../modules/rooms/rooms.service');
const reservationsService = require('../modules/reservations/reservations.service');

const adminUser = db.findOne('users', u => u.role === 'admin');
const testGuest = db.findOne('guests', g => g.full_name === 'David Ochieng');

module.exports = {
  name: 'Room Pricing & Rate History Immutability',
  tests: [
    {
      description: 'Preserves agreed reservation rate when current room price is subsequently increased',
      fn: () => {
        const room = db.findOne('rooms', r => r.room_number === 'R08');
        const initialPrice = room.current_price; // 110,000

        // Create reservation with current rate
        const res = reservationsService.createReservation(
          {
            guest_id: testGuest.id,
            room_id: room.id,
            check_in_date: '2026-11-01',
            check_out_date: '2026-11-03', // 2 nights
            occupancy_count: 1
          },
          adminUser
        );

        assert.strictEqual(res.agreed_room_rate, initialPrice);

        // Administrator increases room R08 price from 110,000 to 150,000
        const newPrice = 150000;
        roomsService.updateRoomPrice(room.id, newPrice, 'Annual price adjustment', adminUser);

        // Fetch refreshed room
        const updatedRoom = db.findById('rooms', room.id);
        assert.strictEqual(updatedRoom.current_price, newPrice);

        // Verify the existing reservation agreed rate is completely UNTOUCHED
        const fetchedReservation = reservationsService.getReservationById(res.id);
        assert.strictEqual(fetchedReservation.agreed_room_rate, initialPrice);
        assert.notStrictEqual(fetchedReservation.agreed_room_rate, updatedRoom.current_price);
      }
    },
    {
      description: 'Appends to room rate history each time a rate change occurs',
      fn: () => {
        const room = db.findOne('rooms', r => r.room_number === 'R08');
        const history = roomsService.getRoomRateHistory(room.id);

        // Should have at least initial opening rate + our adjustment
        assert.ok(history.length >= 2);
        assert.strictEqual(history[0].rate, 150000);
        assert.strictEqual(history[0].reason, 'Annual price adjustment');
        assert.strictEqual(history[0].changed_by_name, adminUser.name);
      }
    }
  ]
};
