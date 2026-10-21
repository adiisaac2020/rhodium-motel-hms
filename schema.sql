-- ============================================================================
-- HOTEL MANAGEMENT SYSTEM (HMS) — PRODUCTION RELATIONAL DATABASE SCHEMA
-- Target Database: PostgreSQL 14+ / SQLite 3.35+ compatible
-- Designed for 18 initial rooms, scalable to 50+ rooms without schema changes.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. USERS, ROLES & PERMISSIONS (RBAC)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS roles (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS permissions (
    id VARCHAR(36) PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL,
    module VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id VARCHAR(36) NOT NULL,
    permission_code VARCHAR(100) NOT NULL,
    PRIMARY KEY (role_id, permission_code),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    phone VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role) REFERENCES roles(name) ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- ----------------------------------------------------------------------------
-- 2. ROOMS, RATES & STATUS WORKFLOW
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS rooms (
    id VARCHAR(36) PRIMARY KEY,
    room_number VARCHAR(20) UNIQUE NOT NULL,
    floor INTEGER NOT NULL,
    bed_count INTEGER NOT NULL DEFAULT 1 CHECK (bed_count = 1),
    max_occupancy INTEGER NOT NULL DEFAULT 2 CHECK (max_occupancy = 2),
    current_price NUMERIC(12, 2) NOT NULL CHECK (current_price > 0),
    status VARCHAR(30) NOT NULL DEFAULT 'Available' 
        CHECK (status IN ('Available', 'Reserved', 'Occupied', 'Dirty', 'Cleaning', 'Inspected', 'Out of Order', 'Maintenance')),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rooms_number ON rooms(room_number);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);
CREATE INDEX IF NOT EXISTS idx_rooms_active ON rooms(is_active);

-- Room Pricing History (Guarantees historical and agreed rates are never lost)
CREATE TABLE IF NOT EXISTS room_rate_history (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL,
    rate NUMERIC(12, 2) NOT NULL CHECK (rate > 0),
    effective_from TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    changed_by_user_id VARCHAR(36),
    changed_by_name VARCHAR(150),
    reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_history_room ON room_rate_history(room_id);

-- Operational Room Status Lifecycle History (Audit & Housekeeping Tracking)
CREATE TABLE IF NOT EXISTS room_status_history (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL,
    previous_status VARCHAR(30) NOT NULL,
    new_status VARCHAR(30) NOT NULL,
    changed_by_user_id VARCHAR(36),
    changed_by_name VARCHAR(150),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_status_history_room ON room_status_history(room_id);

-- ----------------------------------------------------------------------------
-- 3. GUESTS DIRECTORY & PROFILES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS guests (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(150),
    id_type VARCHAR(50) DEFAULT 'National ID', -- National ID, Passport, Driver License
    id_number VARCHAR(100),
    nationality VARCHAR(100) DEFAULT 'Ugandan',
    address TEXT,
    emergency_contact_name VARCHAR(150),
    emergency_contact_phone VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_guests_phone ON guests(phone);
CREATE INDEX IF NOT EXISTS idx_guests_email ON guests(email);
CREATE INDEX IF NOT EXISTS idx_guests_id_number ON guests(id_number);
CREATE INDEX IF NOT EXISTS idx_guests_full_name ON guests(full_name);

-- ----------------------------------------------------------------------------
-- 4. RESERVATIONS & BOOKINGS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS reservations (
    id VARCHAR(36) PRIMARY KEY,
    reservation_code VARCHAR(30) UNIQUE NOT NULL,
    guest_id VARCHAR(36) NOT NULL,
    room_id VARCHAR(36) NOT NULL,
    occupancy_count INTEGER NOT NULL CHECK (occupancy_count BETWEEN 1 AND 2),
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    nights INTEGER NOT NULL CHECK (nights >= 1),
    agreed_room_rate NUMERIC(12, 2) NOT NULL CHECK (agreed_room_rate > 0),
    deposit_amount NUMERIC(12, 2) DEFAULT 0.00 CHECK (deposit_amount >= 0),
    discount_amount NUMERIC(12, 2) DEFAULT 0.00 CHECK (discount_amount >= 0),
    tax_amount NUMERIC(12, 2) DEFAULT 0.00 CHECK (tax_amount >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    status VARCHAR(30) NOT NULL DEFAULT 'Confirmed'
        CHECK (status IN ('Pending', 'Confirmed', 'Checked In', 'Checked Out', 'Cancelled', 'No Show')),
    notes TEXT,
    created_by_user_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE RESTRICT,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    CHECK (check_out_date > check_in_date)
);

CREATE INDEX IF NOT EXISTS idx_reservations_room ON reservations(room_id);
CREATE INDEX IF NOT EXISTS idx_reservations_guest ON reservations(guest_id);
CREATE INDEX IF NOT EXISTS idx_reservations_dates ON reservations(check_in_date, check_out_date);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);

-- ----------------------------------------------------------------------------
-- 5. STAYS & FRONT OFFICE OPERATIONS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS stays (
    id VARCHAR(36) PRIMARY KEY,
    stay_code VARCHAR(30) UNIQUE NOT NULL,
    reservation_id VARCHAR(36),
    guest_id VARCHAR(36) NOT NULL,
    room_id VARCHAR(36) NOT NULL,
    occupancy_count INTEGER NOT NULL DEFAULT 1 CHECK (occupancy_count BETWEEN 1 AND 2),
    check_in_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expected_check_out_time TIMESTAMP NOT NULL,
    actual_check_out_time TIMESTAMP,
    status VARCHAR(30) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed')),
    checked_in_by_user_id VARCHAR(36),
    checked_out_by_user_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE SET NULL,
    FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE RESTRICT,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT,
    FOREIGN KEY (checked_in_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (checked_out_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_stays_status ON stays(status);
CREATE INDEX IF NOT EXISTS idx_stays_room ON stays(room_id);
CREATE INDEX IF NOT EXISTS idx_stays_guest ON stays(guest_id);

-- ----------------------------------------------------------------------------
-- 6. GUEST FOLIOS, BILLING & TRANSACTIONS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS folios (
    id VARCHAR(36) PRIMARY KEY,
    folio_number VARCHAR(30) UNIQUE NOT NULL,
    stay_id VARCHAR(36) NOT NULL,
    guest_id VARCHAR(36) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Closed')),
    total_charges NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_charges >= 0),
    total_payments NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_payments >= 0),
    total_credits NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_credits >= 0),
    balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stay_id) REFERENCES stays(id) ON DELETE CASCADE,
    FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_folios_stay ON folios(stay_id);
CREATE INDEX IF NOT EXISTS idx_folios_guest ON folios(guest_id);
CREATE INDEX IF NOT EXISTS idx_folios_status ON folios(status);

-- Itemized Folio Charges (Room, Restaurant, Laundry, Taxes, etc.)
CREATE TABLE IF NOT EXISTS folio_items (
    id VARCHAR(36) PRIMARY KEY,
    folio_id VARCHAR(36) NOT NULL,
    category VARCHAR(50) NOT NULL 
        CHECK (category IN ('Room', 'Restaurant', 'Laundry', 'Room Service', 'Beverage', 'Tax', 'Discount', 'Other')),
    description VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    total_amount NUMERIC(12, 2) NOT NULL,
    posted_by_user_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (folio_id) REFERENCES folios(id) ON DELETE CASCADE,
    FOREIGN KEY (posted_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_folio_items_folio ON folio_items(folio_id);
CREATE INDEX IF NOT EXISTS idx_folio_items_category ON folio_items(category);

-- Payments (Cash, Mobile Money, Bank Transfer, POS/Card)
CREATE TABLE IF NOT EXISTS payments (
    id VARCHAR(36) PRIMARY KEY,
    payment_number VARCHAR(30) UNIQUE NOT NULL,
    folio_id VARCHAR(36) NOT NULL,
    guest_id VARCHAR(36) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(50) NOT NULL 
        CHECK (payment_method IN ('Cash', 'Mobile Money', 'Bank Transfer', 'Card/POS', 'Other')),
    reference_number VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'Completed' 
        CHECK (status IN ('Completed', 'Reversed', 'Refunded')),
    received_by_user_id VARCHAR(36),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (folio_id) REFERENCES folios(id) ON DELETE RESTRICT,
    FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE RESTRICT,
    FOREIGN KEY (received_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_folio ON payments(folio_id);
CREATE INDEX IF NOT EXISTS idx_payments_method ON payments(payment_method);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at);

-- Refunds (Controlled authorized refunds)
CREATE TABLE IF NOT EXISTS refunds (
    id VARCHAR(36) PRIMARY KEY,
    refund_number VARCHAR(30) UNIQUE NOT NULL,
    payment_id VARCHAR(36) NOT NULL,
    folio_id VARCHAR(36) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    reason TEXT NOT NULL,
    approved_by_user_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT,
    FOREIGN KEY (folio_id) REFERENCES folios(id) ON DELETE RESTRICT,
    FOREIGN KEY (approved_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Invoices & Official Tax Records
CREATE TABLE IF NOT EXISTS invoices (
    id VARCHAR(36) PRIMARY KEY,
    invoice_number VARCHAR(30) UNIQUE NOT NULL,
    stay_id VARCHAR(36) NOT NULL,
    folio_id VARCHAR(36) NOT NULL,
    guest_id VARCHAR(36) NOT NULL,
    issue_date DATE NOT NULL,
    subtotal NUMERIC(12, 2) NOT NULL,
    discount NUMERIC(12, 2) DEFAULT 0.00,
    tax NUMERIC(12, 2) DEFAULT 0.00,
    total NUMERIC(12, 2) NOT NULL,
    paid_amount NUMERIC(12, 2) NOT NULL,
    balance NUMERIC(12, 2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Paid' CHECK (status IN ('Paid', 'Partially Paid', 'Overdue')),
    created_by_user_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (stay_id) REFERENCES stays(id) ON DELETE RESTRICT,
    FOREIGN KEY (folio_id) REFERENCES folios(id) ON DELETE RESTRICT,
    FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
CREATE INDEX IF NOT EXISTS idx_invoices_folio ON invoices(folio_id);

-- ----------------------------------------------------------------------------
-- 7. ACCOUNTING, EXPENSES & DAILY RECONCILIATION
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS expenses (
    id VARCHAR(36) PRIMARY KEY,
    expense_number VARCHAR(30) UNIQUE NOT NULL,
    category VARCHAR(50) NOT NULL 
        CHECK (category IN ('Utilities', 'Food & Beverage', 'Maintenance', 'Housekeeping Supplies', 'Staff/Wages', 'Administrative', 'Other')),
    description VARCHAR(255) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(50) NOT NULL,
    reference_number VARCHAR(100),
    recorded_by_user_id VARCHAR(36),
    expense_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);

-- Daily Financial Cashier Reconciliation Ledger
CREATE TABLE IF NOT EXISTS daily_reconciliations (
    id VARCHAR(36) PRIMARY KEY,
    reconciliation_date DATE NOT NULL,
    cashier_user_id VARCHAR(36) NOT NULL,
    shift VARCHAR(30) DEFAULT 'Day Shift',
    opening_cash NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    cash_collected NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    mobile_money_collected NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    card_collected NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    bank_collected NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    expenses_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    expected_cash_on_hand NUMERIC(12, 2) NOT NULL,
    actual_cash_counted NUMERIC(12, 2) NOT NULL,
    cash_variance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    notes TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'Balanced' CHECK (status IN ('Balanced', 'Discrepancy', 'Pending Review')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cashier_user_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recon_date ON daily_reconciliations(reconciliation_date);

-- ----------------------------------------------------------------------------
-- 8. AUDIT LOGGING (Immutable System-Wide Activity Record)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36),
    user_name VARCHAR(150),
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(50) NOT NULL,
    entity_id VARCHAR(50),
    old_value TEXT,
    new_value TEXT,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

-- ----------------------------------------------------------------------------
-- 9. SYSTEM CONFIGURATION & HOTEL PROFILE
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'general',
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
