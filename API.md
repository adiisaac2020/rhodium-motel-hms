# 🌐 Hotel Management System — REST API Reference

All protected API endpoints require an `Authorization` header formatted as:
```http
Authorization: Bearer <JWT_TOKEN>
```

---

## 1. Authentication

### `POST /api/auth/login`
Authenticates a user by email and password.
* **Access**: Public
* **Request Body**:
  ```json
  {
    "email": "receptionist@hotel.com",
    "password": "Reception@123"
  }
  ```
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "data": {
      "token": "eyJhbGciOi...",
      "user": {
        "id": "usr-receptionist",
        "name": "Front Desk Officer",
        "email": "receptionist@hotel.com",
        "role": "receptionist",
        "phone": "+256 700 000 004",
        "last_login": "2026-09-30T14:22:00.000Z"
      },
      "permissions": ["rooms:view", "frontoffice:checkin", "..."]
    }
  }
  ```

### `GET /api/auth/me`
Returns current session profile and granted permissions.
* **Access**: Authenticated

---

## 2. Rooms & Pricing

### `GET /api/rooms`
List all rooms with current operational statuses and individual rates.
* **Access**: Authenticated (`rooms:view`)
* **Query Params**: `status`, `floor`, `is_active`

### `GET /api/rooms/availability`
Checks room availability for a requested date range. Automatically excludes conflicting reservations, maintenance, and out of order rooms.
* **Access**: Authenticated (`rooms:view`)
* **Query Params**:
  * `check_in` (e.g. `2026-10-15`)
  * `check_out` (e.g. `2026-10-17`)

### `PATCH /api/rooms/:id/price`
Adjusts a room's individual price and records an entry in `room_rate_history`.
* **Access**: Admin, Manager (`rooms:rate_change`)
* **Request Body**:
  ```json
  {
    "new_price": 120000,
    "reason": "High season holiday rate adjustment"
  }
  ```

### `GET /api/rooms/:id/rate-history`
Returns chronological rate history for the room.
* **Access**: Authenticated (`rooms:view`)

### `PATCH /api/rooms/:id/status`
Updates operational room status (`Available`, `Dirty`, `Cleaning`, `Inspected`, `Maintenance`, `Out of Order`).
* **Access**: Authenticated (`rooms:status_change`)

---

## 3. Reservations

### `GET /api/reservations`
* **Access**: Authenticated (`reservations:view`)
* **Query Params**: `status`, `room_id`, `guest_id`, `search`

### `POST /api/reservations`
Creates a confirmed reservation with date collision check and locked agreed rate.
* **Access**: Admin, Manager, Receptionist (`reservations:create`)
* **Request Body**:
  ```json
  {
    "guest_id": "gst-001",
    "room_id": "room-uuid",
    "check_in_date": "2026-10-20",
    "check_out_date": "2026-10-22",
    "occupancy_count": 2,
    "deposit_amount": 50000,
    "notes": "Late check-in requested"
  }
  ```

### `PATCH /api/reservations/:id/cancel`
Cancels reservation and reverts room to Available if currently Reserved.
* **Access**: Admin, Manager, Receptionist (`reservations:cancel`)

---

## 4. Front Office Operations

### `POST /api/frontoffice/walkin`
Performs immediate walk-in guest registration, room assignment, stay creation, folio creation, and deposit recording in a single atomic transaction.
* **Access**: Admin, Manager, Receptionist (`frontoffice:walkin`)
* **Request Body**:
  ```json
  {
    "room_id": "room-uuid",
    "guest_id": "gst-001",
    "occupancy_count": 1,
    "nights": 2,
    "deposit_amount": 100000,
    "payment_method": "Mobile Money",
    "payment_ref": "MTN-MM-948201"
  }
  ```

### `POST /api/frontoffice/checkin`
Checks in an existing confirmed reservation.
* **Access**: Admin, Manager, Receptionist (`frontoffice:checkin`)

### `POST /api/frontoffice/checkout/:stayId`
Completes stay check-out. Enforces zero balance, marks room as **Dirty**, and creates a final invoice.
* **Access**: Admin, Manager, Receptionist (`frontoffice:checkout`)
* **Request Body**:
  ```json
  {
    "payment_amount": 50000,
    "payment_method": "Cash",
    "payment_ref": "CSH-CHKOUT-001"
  }
  ```

---

## 5. Billing & Guest Folios

### `GET /api/billing/folios/:id`
Retrieves full folio ledger with itemized charges, payments, credits, and current balance.
* **Access**: Authenticated (`folios:view`)

### `POST /api/billing/folios/:id/charges`
Posts an itemized charge to a guest folio.
* **Access**: Admin, Manager, Accountant, Receptionist (`folios:add_charge`)
* **Request Body**:
  ```json
  {
    "category": "Restaurant",
    "description": "Room Service Dinner: Whole Tilapia Fish",
    "quantity": 1,
    "unit_price": 35000
  }
  ```

### `POST /api/billing/folios/:id/payments`
Records a payment against a guest folio.
* **Access**: Admin, Manager, Accountant, Receptionist (`folios:add_payment`)
* **Request Body**:
  ```json
  {
    "amount": 100000,
    "payment_method": "Mobile Money",
    "reference_number": "AIRTEL-MM-00918"
  }
  ```

### `POST /api/billing/folios/:id/discounts`
Applies an authorized discount credit to a folio.
* **Access**: Admin, Manager, Accountant (`folios:discount`)

### `POST /api/billing/payments/:paymentId/refunds`
Processes an authorized refund for a previous payment.
* **Access**: Admin, Manager, Accountant (`folios:refund`)

---

## 6. Accounting & Reconciliation

### `GET /api/accounting/summary`
Returns financial metrics: Room revenue, F&B revenue, Laundry revenue, operating expenses, and net profit.
* **Access**: Admin, Manager, Accountant (`accounting:view`)

### `POST /api/accounting/expenses`
Records an operational expense voucher.
* **Access**: Admin, Manager, Accountant (`accounting:expenses`)

### `POST /api/accounting/reconciliations`
Submits a daily shift cashier reconciliation ledger.
* **Access**: Admin, Manager, Accountant (`accounting:reconciliation`)

---

## 7. Reports & Audits

### `GET /api/reports/daily`
Front office daily arrivals, departures, in-house guests, and status inventory.
* **Access**: Authenticated (`reports:view`)

### `GET /api/reports/kpi`
Management hospitality KPIs: Occupancy Rate %, ADR, RevPAR, and room revenue performance.
* **Access**: Authenticated (`reports:view`)

### `GET /api/audit`
Immutable system audit logs with filters.
* **Access**: Admin, Manager, Accountant (`audit:view`)
