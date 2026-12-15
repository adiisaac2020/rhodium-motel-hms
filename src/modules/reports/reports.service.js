const db = require('../../database/db');

class ReportsService {
  /**
   * Front office operational report for a specific date (defaults to today)
   */
  getFrontOfficeDailyReport(dateStr) {
    const targetDate = dateStr || new Date().toISOString().split('T')[0];

    // Total rooms
    const allRooms = db.find('rooms');
    const totalRooms = allRooms.length;

    // Today's Arrivals (Confirmed reservations starting on targetDate)
    const arrivals = db.find('reservations', r => {
      return r.check_in_date === targetDate && (r.status === 'Confirmed' || r.status === 'Checked In');
    }).map(r => {
      let guest = r.guest_id ? db.findById('guests', r.guest_id) : null;
      if (!guest && r.guest_id) guest = db.findOne('guests', g => g.id === r.guest_id);
      const room = r.room_id ? db.findById('rooms', r.room_id) : null;
      return {
        reservation_code: r.reservation_code,
        guest_name: guest ? guest.full_name : 'Registered Guest',
        guest_phone: guest ? guest.phone : '',
        room_number: room ? room.room_number : '',
        nights: r.nights,
        agreed_rate: r.agreed_room_rate,
        status: r.status
      };
    });

    // Today's Departures (Stays expected to check out on targetDate or reservations ending on targetDate)
    const departures = db.find('stays', s => {
      const outDate = s.expected_check_out_time.split('T')[0];
      return outDate === targetDate;
    }).map(s => {
      let guest = s.guest_id ? db.findById('guests', s.guest_id) : null;
      if (!guest && s.guest_id) guest = db.findOne('guests', g => g.id === s.guest_id);
      const room = s.room_id ? db.findById('rooms', s.room_id) : null;
      const folio = db.findOne('folios', f => f.stay_id === s.id);
      return {
        stay_code: s.stay_code,
        guest_name: guest ? guest.full_name : 'In-House Guest',
        room_number: room ? room.room_number : '',
        status: s.status,
        folio_balance: folio ? folio.balance : 0
      };
    });

    // Current In-House Guests
    const activeStays = db.find('stays', s => s.status === 'Active').map(s => {
      let guest = s.guest_id ? db.findById('guests', s.guest_id) : null;
      if (!guest && s.guest_id) guest = db.findOne('guests', g => g.id === s.guest_id);
      const room = s.room_id ? db.findById('rooms', s.room_id) : null;
      const folio = db.findOne('folios', f => f.stay_id === s.id);
      return {
        stay_id: s.id,
        stay_code: s.stay_code,
        room_number: room ? room.room_number : '',
        guest_name: guest ? guest.full_name : 'In-House Guest',
        guest_phone: guest ? guest.phone : '',
        check_in_time: s.check_in_time,
        expected_check_out: s.expected_check_out_time,
        occupancy_count: s.occupancy_count,
        folio_balance: folio ? folio.balance : 0
      };
    });

    // Room status summary counts
    const statusCounts = {
      Available: 0,
      Reserved: 0,
      Occupied: 0,
      Dirty: 0,
      Cleaning: 0,
      Inspected: 0,
      'Out of Order': 0,
      Maintenance: 0
    };

    allRooms.forEach(r => {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    });

    return {
      date: targetDate,
      total_rooms: totalRooms,
      status_counts: statusCounts,
      arrivals_today: {
        count: arrivals.length,
        items: arrivals
      },
      departures_today: {
        count: departures.length,
        items: departures
      },
      in_house_guests: {
        count: activeStays.length,
        items: activeStays
      }
    };
  }

  /**
   * Management Performance KPI Report (Occupancy %, ADR, RevPAR, Room Performance)
   */
  getManagementKPIReport() {
    const allRooms = db.find('rooms');
    const totalRooms = allRooms.length;
    const occupiedRooms = allRooms.filter(r => r.status === 'Occupied').length;
    const availableRooms = allRooms.filter(r => r.status === 'Available').length;
    const reservedRooms = allRooms.filter(r => r.status === 'Reserved').length;
    const dirtyRooms = allRooms.filter(r => r.status === 'Dirty' || r.status === 'Cleaning').length;
    const maintenanceRooms = allRooms.filter(r => r.status === 'Maintenance' || r.status === 'Out of Order').length;

    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 1000) / 10 : 0;

    // Room revenue from folio items
    const roomItems = db.find('folio_items', i => i.category === 'Room');
    const totalRoomRevenue = roomItems.reduce((sum, i) => sum + (parseFloat(i.total_amount) || 0), 0);

    // Active stays count for current ADR
    const activeStays = db.find('stays', s => s.status === 'Active');
    const occupiedNights = activeStays.length || 1;

    const activeStaysRevenue = activeStays.reduce((sum, s) => {
      const res = s.reservation_id ? db.findById('reservations', s.reservation_id) : null;
      return sum + (res ? res.agreed_room_rate : 0);
    }, 0);

    const averageDailyRate = activeStays.length > 0 ? Math.round(activeStaysRevenue / activeStays.length) : (totalRooms > 0 ? Math.round(allRooms.reduce((sum, r) => sum + r.current_price, 0) / totalRooms) : 0);
    const revPAR = totalRooms > 0 ? Math.round((occupancyRate / 100) * averageDailyRate) : 0;

    // Room performance breakdown
    const roomPerformance = allRooms.map(room => {
      const staysInRoom = db.find('stays', s => s.room_id === room.id);
      const foliosInRoom = staysInRoom.map(s => db.findOne('folios', f => f.stay_id === s.id)).filter(Boolean);
      const roomCharges = foliosInRoom.reduce((sum, f) => {
        const fItems = db.find('folio_items', i => i.folio_id === f.id && i.category === 'Room');
        return sum + fItems.reduce((s2, item) => s2 + (parseFloat(item.total_amount) || 0), 0);
      }, 0);

      return {
        room_number: room.room_number,
        floor: room.floor,
        current_price: room.current_price,
        status: room.status,
        total_stays: staysInRoom.length,
        total_revenue_generated: roomCharges
      };
    }).sort((a, b) => b.total_revenue_generated - a.total_revenue_generated);

    // Today's collections
    const today = new Date().toISOString().split('T')[0];
    const todayPayments = db.find('payments', p => p.status === 'Completed' && p.created_at.split('T')[0] === today);
    const todayRevenue = todayPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

    // All-time outstanding balances
    const folios = db.find('folios');
    const totalOutstanding = folios.reduce((sum, f) => sum + (parseFloat(f.balance) || 0), 0);

    return {
      kpi: {
        total_rooms: totalRooms,
        occupied_rooms: occupiedRooms,
        available_rooms: availableRooms,
        reserved_rooms: reservedRooms,
        dirty_rooms: dirtyRooms,
        maintenance_rooms: maintenanceRooms,
        occupancy_rate_percent: occupancyRate,
        average_daily_rate: averageDailyRate,
        rev_par: revPAR,
        today_payments_received: todayRevenue,
        total_outstanding_balances: totalOutstanding
      },
      room_performance: roomPerformance
    };
  }
}

module.exports = new ReportsService();
