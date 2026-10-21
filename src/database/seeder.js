const bcrypt = require('bcryptjs');
const db = require('./db');
const config = require('../config');

function seed(force = false) {
  const existingUsers = db.find('users');
  if (existingUsers.length > 0 && !force) {
    console.log('[Seeder] Database already populated, skipping seed.');
    return;
  }

  console.log('[Seeder] Initializing database with real-world hotel seed data...');

  // Clear existing collections if forcing
  if (force) {
    db.data = db._initialSchema();
  }

  // 1. Seed Roles
  const roles = [
    { id: 'role-admin', name: 'admin', description: 'System Administrator - Full system & security configuration' },
    { id: 'role-manager', name: 'manager', description: 'Hotel Operations Manager - Operational oversight, approvals & performance' },
    { id: 'role-accountant', name: 'accountant', description: 'Hotel Accountant - Folios, invoices, payments, reconciliation & revenue' },
    { id: 'role-receptionist', name: 'receptionist', description: 'Front Desk / Receptionist - Guest handling, walk-ins, check-in, check-out' }
  ];
  roles.forEach(r => db.insert('roles', r));

  // 2. Seed Users (Bcrypt hashed)
  const salt = bcrypt.genSaltSync(10);
  const users = [
    {
      id: 'usr-admin',
      name: 'System Administrator',
      email: 'admin@hotel.com',
      password_hash: bcrypt.hashSync('Admin@123', salt),
      role: 'admin',
      phone: '+256 700 000 001',
      is_active: true
    },
    {
      id: 'usr-manager',
      name: 'Operations Manager',
      email: 'manager@hotel.com',
      password_hash: bcrypt.hashSync('Manager@123', salt),
      role: 'manager',
      phone: '+256 700 000 002',
      is_active: true
    },
    {
      id: 'usr-accountant',
      name: 'Senior Hotel Accountant',
      email: 'accountant@hotel.com',
      password_hash: bcrypt.hashSync('Accountant@123', salt),
      role: 'accountant',
      phone: '+256 700 000 003',
      is_active: true
    },
    {
      id: 'usr-receptionist',
      name: 'Front Desk Officer',
      email: 'receptionist@hotel.com',
      password_hash: bcrypt.hashSync('Reception@123', salt),
      role: 'receptionist',
      phone: '+256 700 000 004',
      is_active: true
    }
  ];
  users.forEach(u => db.insert('users', u));

  // 3. Seed Exactly 18 Initial Rooms
  // 1 Bed, Max 2 Occupants, Distinct individual room pricing in UGX
  const initialRooms = [
    // Floor 1 (Standard & Deluxe Ground Floor: R01 to R06)
    { room_number: 'R01', floor: 1, current_price: 80000, status: 'Available', description: 'Standard Room, Garden View' },
    { room_number: 'R02', floor: 1, current_price: 80000, status: 'Available', description: 'Standard Room, Garden View' },
    { room_number: 'R03', floor: 1, current_price: 90000, status: 'Available', description: 'Standard Plus Room, Quiet Corner' },
    { room_number: 'R04', floor: 1, current_price: 100000, status: 'Occupied', description: 'Deluxe Single (In-house Guest: Grace Nakato)' },
    { room_number: 'R05', floor: 1, current_price: 100000, status: 'Reserved', description: 'Deluxe Single (Arriving: Sarah Jenkins)' },
    { room_number: 'R06', floor: 1, current_price: 100000, status: 'Dirty', description: 'Deluxe Single (Awaiting Housekeeping)' },

    // Floor 2 (Deluxe Executive First Floor: R07 to R12)
    { room_number: 'R07', floor: 2, current_price: 110000, status: 'Available', description: 'Deluxe Executive, Sunset View' },
    { room_number: 'R08', floor: 2, current_price: 110000, status: 'Available', description: 'Deluxe Executive, Sunset View' },
    { room_number: 'R09', floor: 2, current_price: 120000, status: 'Cleaning', description: 'Deluxe Executive Balcony (Cleaning in progress)' },
    { room_number: 'R10', floor: 2, current_price: 120000, status: 'Available', description: 'Deluxe Executive Balcony' },
    { room_number: 'R11', floor: 2, current_price: 130000, status: 'Available', description: 'Executive Suite Junior, Workstation Desk' },
    { room_number: 'R12', floor: 2, current_price: 130000, status: 'Available', description: 'Executive Suite Junior, Workstation Desk' },

    // Floor 3 (Premium Suites Top Floor: R13 to R18)
    { room_number: 'R13', floor: 3, current_price: 140000, status: 'Available', description: 'Premium Suite Top Floor, Panoramic Vista' },
    { room_number: 'R14', floor: 3, current_price: 150000, status: 'Inspected', description: 'Premium Panoramic View (Inspected & Ready)' },
    { room_number: 'R15', floor: 3, current_price: 150000, status: 'Available', description: 'Premium Panoramic View' },
    { room_number: 'R16', floor: 3, current_price: 160000, status: 'Maintenance', description: 'Presidential Single Wing A (Air conditioner overhaul)' },
    { room_number: 'R17', floor: 3, current_price: 160000, status: 'Available', description: 'Presidential Single Wing B' },
    { room_number: 'R18', floor: 3, current_price: 180000, status: 'Available', description: 'Rhodium Presidential Luxury Suite, Luxury Jacuzzi' }
  ];

  const roomRecords = [];
  initialRooms.forEach(room => {
    const r = db.insert('rooms', {
      room_number: room.room_number,
      floor: room.floor,
      bed_count: 1,
      max_occupancy: 2,
      current_price: room.current_price,
      status: room.status,
      description: room.description,
      is_active: true
    });
    roomRecords.push(r);

    // Initial Rate History for each room
    db.insert('room_rate_history', {
      room_id: r.id,
      rate: r.current_price,
      effective_from: new Date().toISOString(),
      changed_by_user_id: 'usr-admin',
      changed_by_name: 'System Administrator',
      reason: 'Initial hotel opening room rate schedule'
    });
  });

  // 4. Seed Guests
  const guests = [
    {
      id: 'gst-001',
      full_name: 'Grace Nakato',
      phone: '+256 772 123456',
      email: 'grace.nakato@example.com',
      id_type: 'National ID',
      id_number: 'CM90281023',
      nationality: 'Ugandan',
      address: 'Plot 82 Buganda Road, Kampala',
      emergency_contact_name: 'John Nakato (Brother)',
      emergency_contact_phone: '+256 772 999888',
      notes: 'Prefers quiet corner room on ground floor'
    },
    {
      id: 'gst-002',
      full_name: 'David Ochieng',
      phone: '+256 701 987654',
      email: 'david.ochieng@example.com',
      id_type: 'National ID',
      id_number: 'CF85930211',
      nationality: 'Ugandan',
      address: 'Airport Road, Entebbe',
      emergency_contact_name: 'Mary Ochieng',
      emergency_contact_phone: '+256 701 112233',
      notes: 'Frequent corporate guest'
    },
    {
      id: 'gst-003',
      full_name: 'Sarah Jenkins',
      phone: '+44 7911 123456',
      email: 'sarah.j@example.co.uk',
      id_type: 'Passport',
      id_number: 'P89201948',
      nationality: 'British',
      address: '22 Baker Street, London NW1 6XE, UK',
      emergency_contact_name: 'Oliver Jenkins',
      emergency_contact_phone: '+44 7911 654321',
      notes: 'Visiting for eco-tourism conference'
    },
    {
      id: 'gst-004',
      full_name: 'Emmanuel Mukasa',
      phone: '+256 782 555666',
      email: 'emmanuel.m@example.com',
      id_type: 'National ID',
      id_number: 'CM77291033',
      nationality: 'Ugandan',
      address: 'Main Street, Jinja',
      notes: 'Requires invoice addressed to Nile Agri Holdings'
    }
  ];
  guests.forEach(g => db.insert('guests', g));

  // Today's date calculations
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];
  const dayAfter = new Date(today);
  dayAfter.setDate(dayAfter.getDate() + 2);
  const dayAfterStr = dayAfter.toISOString().split('T')[0];
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const roomR04 = roomRecords.find(r => r.room_number === 'R04');
  const roomR05 = roomRecords.find(r => r.room_number === 'R05');

  // 5. Active Stay for Room R04 (Grace Nakato)
  if (roomR04) {
    const resR04 = db.insert('reservations', {
      id: 'res-R04-active',
      reservation_code: 'RES-1001',
      guest_id: 'gst-001',
      room_id: roomR04.id,
      occupancy_count: 1,
      check_in_date: yesterdayStr,
      check_out_date: tomorrowStr,
      nights: 2,
      agreed_room_rate: 100000,
      deposit_amount: 100000,
      discount_amount: 0,
      tax_amount: 36000,
      total_amount: 236000,
      status: 'Checked In',
      notes: 'Checked in yesterday via front desk. Paid UGX 100,000 initial deposit.',
      created_by_user_id: 'usr-receptionist'
    });

    const stayR04 = db.insert('stays', {
      id: 'stay-R04-active',
      stay_code: 'STY-1001',
      reservation_id: resR04.id,
      guest_id: 'gst-001',
      room_id: roomR04.id,
      occupancy_count: 1,
      check_in_time: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      expected_check_out_time: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      status: 'Active',
      checked_in_by_user_id: 'usr-receptionist'
    });

    const folioR04 = db.insert('folios', {
      id: 'fol-R04-active',
      folio_number: 'FOL-1001',
      stay_id: stayR04.id,
      guest_id: 'gst-001',
      status: 'Open',
      total_charges: 250000,
      total_payments: 150000,
      total_credits: 0,
      balance: 100000
    });

    // Folio items
    db.insert('folio_items', {
      folio_id: folioR04.id,
      category: 'Room',
      description: 'Room Charge - Room R04 (Night 1)',
      quantity: 1,
      unit_price: 100000,
      total_amount: 100000,
      posted_by_user_id: 'usr-receptionist'
    });
    db.insert('folio_items', {
      folio_id: folioR04.id,
      category: 'Room',
      description: 'Room Charge - Room R04 (Night 2)',
      quantity: 1,
      unit_price: 100000,
      total_amount: 100000,
      posted_by_user_id: 'usr-receptionist'
    });
    db.insert('folio_items', {
      folio_id: folioR04.id,
      category: 'Restaurant',
      description: 'Dinner: Whole Tilapia Fish with Garlic Chips & Fresh Orange Juice',
      quantity: 1,
      unit_price: 35000,
      total_amount: 35000,
      posted_by_user_id: 'usr-receptionist'
    });
    db.insert('folio_items', {
      folio_id: folioR04.id,
      category: 'Laundry',
      description: 'Laundry: Express Wash & Press (2 shirts, 1 trouser)',
      quantity: 1,
      unit_price: 15000,
      total_amount: 15000,
      posted_by_user_id: 'usr-receptionist'
    });

    // Payments posted to Folio
    db.insert('payments', {
      payment_number: 'PAY-1001',
      folio_id: folioR04.id,
      guest_id: 'gst-001',
      amount: 100000,
      payment_method: 'Mobile Money',
      reference_number: 'MTN-MM-948201',
      status: 'Completed',
      received_by_user_id: 'usr-receptionist',
      notes: 'Initial check-in deposit received via MTN Mobile Money'
    });
    db.insert('payments', {
      payment_number: 'PAY-1002',
      folio_id: folioR04.id,
      guest_id: 'gst-001',
      amount: 50000,
      payment_method: 'Cash',
      reference_number: 'CSH-0042',
      status: 'Completed',
      received_by_user_id: 'usr-receptionist',
      notes: 'Part cash settlement at front desk'
    });
  }

  // 6. Upcoming Confirmed Reservation for Room R05 (Sarah Jenkins)
  if (roomR05) {
    db.insert('reservations', {
      id: 'res-R05-confirmed',
      reservation_code: 'RES-1002',
      guest_id: 'gst-003',
      room_id: roomR05.id,
      occupancy_count: 2,
      check_in_date: todayStr,
      check_out_date: dayAfterStr,
      nights: 2,
      agreed_room_rate: 100000,
      deposit_amount: 100000,
      discount_amount: 0,
      tax_amount: 36000,
      total_amount: 236000,
      status: 'Confirmed',
      notes: 'Arriving today evening. Confirmed via phone booking.',
      created_by_user_id: 'usr-manager'
    });
  }

  // 7. Seed Operational Expenses
  const expenses = [
    {
      expense_number: 'EXP-1001',
      category: 'Utilities',
      description: 'National Water & Sewerage Corporation (NWSC) - Monthly Water Supply',
      amount: 450000,
      payment_method: 'Bank Transfer',
      reference_number: 'NWSC-BILL-88902',
      recorded_by_user_id: 'usr-accountant',
      expense_date: todayStr
    },
    {
      expense_number: 'EXP-1002',
      category: 'Food & Beverage',
      description: 'Nakasero Market: Fresh Meat, Tilapia Fish, Vegetables & Spices for Restaurant',
      amount: 320000,
      payment_method: 'Cash',
      reference_number: 'CSH-EXP-019',
      recorded_by_user_id: 'usr-accountant',
      expense_date: todayStr
    },
    {
      expense_number: 'EXP-1003',
      category: 'Maintenance',
      description: 'Room R16 AC Compressor replacement parts & technician labor',
      amount: 180000,
      payment_method: 'Mobile Money',
      reference_number: 'AIRTEL-MM-33902',
      recorded_by_user_id: 'usr-accountant',
      expense_date: yesterdayStr
    }
  ];
  expenses.forEach(e => db.insert('expenses', e));

  // 8. Seed Audit Log entries
  const initialAuditLogs = [
    {
      user_id: 'usr-admin',
      user_name: 'System Administrator',
      action: 'SYSTEM_INITIALIZATION',
      entity: 'system',
      entity_id: 'hotel-core',
      old_value: null,
      new_value: 'Configured 18 rooms (R01-R18), rate history, and initial users',
      ip_address: '127.0.0.1',
      user_agent: 'Antigravity Core Initializer'
    },
    {
      user_id: 'usr-receptionist',
      user_name: 'Front Desk Officer',
      action: 'CHECK_IN',
      entity: 'stays',
      entity_id: 'stay-R04-active',
      old_value: 'Room R04: Available',
      new_value: 'Room R04: Occupied (Grace Nakato)',
      ip_address: '192.168.1.15',
      user_agent: 'FrontDesk-Station-1'
    }
  ];
  initialAuditLogs.forEach(a => db.insert('audit_logs', a));

  // 9. System Settings
  const settings = [
    { setting_key: 'hotel_name', setting_value: config.hotel.name, category: 'general', description: 'Official hotel business name' },
    { setting_key: 'hotel_currency', setting_value: config.hotel.currency, category: 'finance', description: 'Primary operating currency code' },
    { setting_key: 'hotel_tax_rate', setting_value: String(config.hotel.taxRate), category: 'finance', description: 'Standard Value Added Tax (VAT) rate %' },
    { setting_key: 'hotel_address', setting_value: config.hotel.address, category: 'general', description: 'Physical address printed on invoices' },
    { setting_key: 'hotel_phone', setting_value: config.hotel.phone, category: 'general', description: 'Front desk reception contact' },
    { setting_key: 'hotel_email', setting_value: config.hotel.email, category: 'general', description: 'Hotel operational email' },
    { setting_key: 'check_in_time', setting_value: '14:00', category: 'operations', description: 'Standard guest check-in time' },
    { setting_key: 'check_out_time', setting_value: '11:00', category: 'operations', description: 'Standard guest check-out time' }
  ];
  settings.forEach(s => db.insert('system_settings', s));

  console.log('[Seeder] Hotel database successfully populated with 18 rooms, 4 roles/users, active stays, and sample financial transactions.');
}

module.exports = { seed };
