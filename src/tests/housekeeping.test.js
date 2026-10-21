const assert = require('assert');
const db = require('../database/db');
const roomsService = require('../modules/rooms/rooms.service');

const receptionistUser = db.findOne('users', u => u.role === 'receptionist');

module.exports = {
  name: 'Housekeeping Operational Workflow & Room Status Progression',
  tests: [
    {
      description: 'Progresses room through housekeeping cycle: Dirty -> Cleaning -> Inspected -> Available',
      fn: () => {
        // Room R06 was seeded as Dirty
        const room = db.findOne('rooms', r => r.room_number === 'R06');
        assert.strictEqual(room.status, 'Dirty');

        // 1. Housekeeper begins cleaning
        const step1 = roomsService.updateRoomStatus(room.id, 'Cleaning', 'Housekeeper assigned', receptionistUser);
        assert.strictEqual(step1.status, 'Cleaning');

        // 2. Housekeeper finishes, marks Inspected
        const step2 = roomsService.updateRoomStatus(room.id, 'Inspected', 'Floor supervisor verified clean linen & amenities', receptionistUser);
        assert.strictEqual(step2.status, 'Inspected');

        // 3. Front desk accepts room back to Available inventory
        const step3 = roomsService.updateRoomStatus(room.id, 'Available', 'Room ready for guest assignment', receptionistUser);
        assert.strictEqual(step3.status, 'Available');
      }
    },
    {
      description: 'Prevents marking an Occupied room as Available while active stay is ongoing',
      fn: () => {
        // Room R04 is occupied by Grace Nakato
        const occupiedRoom = db.findOne('rooms', r => r.room_number === 'R04');
        assert.strictEqual(occupiedRoom.status, 'Occupied');

        assert.throws(
          () => {
            roomsService.updateRoomStatus(occupiedRoom.id, 'Available', 'Attempted override', receptionistUser);
          },
          err => {
            return err.code === 'ACTIVE_STAY_CONFLICT';
          }
        );
      }
    },
    {
      description: 'Excludes Maintenance and Out of Order rooms from available room queries',
      fn: () => {
        // Room R16 is in Maintenance
        const mRoom = db.findOne('rooms', r => r.room_number === 'R16');
        assert.strictEqual(mRoom.status, 'Maintenance');

        const available = roomsService.getAvailableRoomsForDates('2026-12-01', '2026-12-05');
        const containsMaintenanceRoom = available.some(r => r.id === mRoom.id);
        assert.strictEqual(containsMaintenanceRoom, false, 'Maintenance room must not appear in available inventory');
      }
    }
  ]
};
