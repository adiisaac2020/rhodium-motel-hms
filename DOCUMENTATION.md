# 📖 Hotel Management System (HMS) — Comprehensive Operations & Technical Manual

Welcome to the complete documentation for the **Hotel Management System (HMS)**. This manual provides detailed instructions for hotel staff, accountants, managers, administrators, and developers.

---

## 📑 Table of Contents

1. [System Overview & Architecture](#1-system-overview--architecture)
2. [Quick Start & Installation](#2-quick-start--installation)
3. [Database Architecture & Persistence](#3-database-architecture--persistence)
4. [Hotel Layout, Rooms & Pricing Engine](#4-hotel-layout-rooms--pricing-engine)
5. [User Roles & Role-Based Access Control (RBAC)](#5-user-roles--role-based-access-control-rbac)
6. [Operational Workflows (Step-by-Step)](#6-operational-workflows-step-by-step)
   - [Walk-In Guest Check-In](#61-walk-in-guest-check-in)
   - [Advance Reservations & Collision Prevention](#62-advance-reservations--collision-prevention)
   - [Standard Reservation Check-In](#63-standard-reservation-check-in)
   - [Guest Folio Billing (Charges, Discounts, Taxes)](#64-guest-folio-billing-charges-discounts-taxes)
   - [Payment Processing Across Channels](#65-payment-processing-across-channels)
   - [Check-Out & Settlement Process](#66-check-out--settlement-process)
   - [Housekeeping Lifecycle Workflow](#67-housekeeping-lifecycle-workflow)
7. [Accounting, Expenses & Shift Reconciliation](#7-accounting-expenses--shift-reconciliation)
8. [Management Reports & Key Performance Indicators (KPIs)](#8-management-reports--key-performance-indicators-kpis)
9. [System Administration, Settings & Audit Logs](#9-system-administration-settings--audit-logs)
10. [Automated Testing & Business Rule Verification](#10-automated-testing--business-rule-verification)

---

## 1. System Overview & Architecture

The Hotel Management System is built for real-world hotel operations. It prioritizes operational accuracy, financial reconciliation, and data integrity over academic CRUD paradigms.

```
┌─────────────────────────────────────────────────────────────┐
│             Commercial Web Interface (SPA)                  │
│       Desktop & Tablet Optimized • Real-time Room Matrix    │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / JSON (JWT Auth)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Express REST API Application                │
│    RBAC Guards • Request Validation • Error Handling        │
└──────┬───────────────────────┬───────────────────────┬──────┘
       │                       │                       │
       ▼                       ▼                       ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│ Front Office │       │   Billing    │       │  Accounting  │
│  & Rooms     │       │   & Folios   │       │  & Reports   │
└──────┬───────┘       └───────┬──────┘       └───────┬──────┘
       │                       │                       │
       └───────────────────────┼───────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│          Transactional ACID Relational Storage Engine       │
│      Atomic File Persistence (data/database.json)           │
│         ACID Snapshots & Automatic Rollbacks                │
└─────────────────────────────────────────────────────────────┘
```

### Core Technologies
* **Runtime**: Node.js (v18+)
* **Server Framework**: Express.js
* **Security & Auth**: JSON Web Tokens (JWT), BcryptJS password hashing
* **Persistence Layer**: Custom ACID Transactional Storage Engine with atomic file swapping + SQL DDL Schema (`schema.sql` for PostgreSQL/SQLite)
* **Frontend**: Responsive Single-Page Application (Vanilla JavaScript, Modern CSS3 with print stylesheets, SVG icons, zero external CDN dependencies)

---

## 2. Quick Start & Installation

### Prerequisites
* [Node.js](https://nodejs.org/) installed (v18.0 or newer).

### Step 1: Open Terminal in the Project Directory
```powershell
cd "C:\Users\Aniru Denis 256\.gemini\antigravity\scratch\hotel-management-system"
```

### Step 2: Install Dependencies
```powershell
npm install
```
*(Dependencies are pure JavaScript; installs in seconds with zero C++ compilation).*

### Step 3: Launch Application
```powershell
npm start
```
The server will start on **`http://localhost:3000`** and will automatically seed the database on the first run.

### Step 4: Access the System in Your Browser
Open your browser and navigate to:
```
http://localhost:3000
```

---

## 3. Database Architecture & Persistence

The platform utilizes a dual-tier database architecture:

### 3.1 Embedded Transactional Engine (Active by Default)
* **Storage Location**: `data/database.json`
* **ACID Transactions**: Code executing inside `db.transaction(() => { ... })` creates an in-memory snapshot before modifying state. If any error occurs (e.g. insufficient funds, validation failure), the snapshot is restored immediately (atomic rollback).
* **Crash-Safe Atomic Commits**: Updates write to a temporary file (`database.json.tmp.<timestamp>`) and swap atomically using `fs.renameSync()`, preventing corruptions from unexpected power loss.

### 3.2 Enterprise SQL Database Schema (`schema.sql`)
For production installations requiring a dedicated PostgreSQL server, [`schema.sql`](schema.sql) defines 17 relational tables adhering to 3NF normalization:
* Strict `CHECK` constraints (`bed_count = 1`, `max_occupancy = 2`, `check_out_date > check_in_date`).
* Foreign keys with `ON DELETE RESTRICT` for financial and stay integrity.
* Indexes on high-frequency query columns (`room_number`, `phone`, `email`, `dates`).

---

## 4. Hotel Layout, Rooms & Pricing Engine

### 4.1 Physical Capacity Rules
* Initial inventory has **18 individual rooms** distributed across Floors 1, 2, and 3.
* Every room features **1 bed** and a maximum capacity of **2 occupants**.
* The system is scalable beyond 18 rooms via the Administrator "Add Room" interface.

### 4.2 Individual Room Pricing
Pricing is attached to each specific room, rather than generic room categories:

| Room # | Floor | Bed Count | Max Guests | Base Rate / Night | Seed Status | Description |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **101** | Floor 1 | 1 | 2 | UGX 80,000 | Available | Standard Room, Garden View |
| **102** | Floor 1 | 1 | 2 | UGX 80,000 | Available | Standard Room, Garden View |
| **103** | Floor 1 | 1 | 2 | UGX 90,000 | Available | Standard Plus Room, Quiet Corner |
| **104** | Floor 1 | 1 | 2 | UGX 100,000 | Occupied | Deluxe Single Ground Floor (In-house Guest) |
| **105** | Floor 1 | 1 | 2 | UGX 100,000 | Reserved | Deluxe Single Ground Floor (Confirmed Booking) |
| **106** | Floor 1 | 1 | 2 | UGX 100,000 | Dirty | Deluxe Single Ground Floor (Awaiting Clean) |
| **201** | Floor 2 | 1 | 2 | UGX 110,000 | Available | Deluxe Executive, Sunset View |
| **202** | Floor 2 | 1 | 2 | UGX 110,000 | Available | Deluxe Executive, Sunset View |
| **203** | Floor 2 | 1 | 2 | UGX 120,000 | Available | Deluxe Executive Balcony |
| **204** | Floor 2 | 1 | 2 | UGX 120,000 | Cleaning | Deluxe Executive Balcony (Cleaning in progress) |
| **205** | Floor 2 | 1 | 2 | UGX 130,000 | Available | Executive Suite Junior, Workstation |
| **206** | Floor 2 | 1 | 2 | UGX 130,000 | Available | Executive Suite Junior, Workstation |
| **301** | Floor 3 | 1 | 2 | UGX 140,000 | Available | Premium Suite Top Floor, Panoramic Vista |
| **302** | Floor 3 | 1 | 2 | UGX 140,000 | Available | Premium Suite Top Floor, Panoramic Vista |
| **303** | Floor 3 | 1 | 2 | UGX 150,000 | Inspected | Premium Panoramic View (Inspected & Ready) |
| **304** | Floor 3 | 1 | 2 | UGX 150,000 | Available | Premium Panoramic View |
| **305** | Floor 3 | 1 | 2 | UGX 160,000 | Maintenance | Presidential Single Wing A (AC overhaul) |
| **306** | Floor 3 | 1 | 2 | UGX 180,000 | Available | Presidential Single Wing B, Luxury Jacuzzi |

### 4.3 Rate History Immutability Principle
When a reservation is created, the room's current price is copied and locked in as `agreed_room_rate`.
If an Administrator or Manager subsequently alters the room price:
1. The new price attaches only to future reservations.
2. A timestamped record is logged in `room_rate_history` with the author and reason.
3. Existing reservations and active guest stays **strictly retain their original agreed price**.

---

## 5. User Roles & Role-Based Access Control (RBAC)

The system supports four distinct operational profiles:

```
┌─────────────────────────────────────────────────────────────┐
│                    RBAC Permissions Matrix                  │
├───────────────────────┬───────┬─────────┬────────────┬──────┤
│ Feature / Capability  │ Admin │ Manager │ Accountant │ Rec. │
├───────────────────────┼───────┼─────────┼────────────┼──────┤
│ Room Matrix & Status  │   ✓   │    ✓    │     ✓      │  ✓   │
│ Walk-in & Check-In    │   ✓   │    ✓    │     ✗      │  ✓   │
│ Check-Out & Settle    │   ✓   │    ✓    │     ✗      │  ✓   │
│ Post Folio Charges    │   ✓   │    ✓    │     ✓      │  ✓   │
│ Apply Discounts       │   ✓   │    ✓    │     ✓      │  ✗   │
│ Process Refunds       │   ✓   │    ✓    │     ✓      │  ✗   │
│ Housekeeping Flow     │   ✓   │    ✓    │     ✗      │  ✓   │
│ Adjust Base Pricing   │   ✓   │    ✓    │     ✗      │  ✗   │
│ Add New Rooms         │   ✓   │    ✓    │     ✗      │  ✗   │
│ Record Expenses       │   ✓   │    ✓    │     ✓      │  ✗   │
│ Shift Reconciliation  │   ✓   │    ✓    │     ✓      │  ✗   │
│ Financial Reports     │   ✓   │    ✓    │     ✓      │  ✗   │
│ Front Office Reports  │   ✓   │    ✓    │     ✓      │  ✓   │
│ User Accounts Admin   │   ✓   │    ✗    │     ✗      │  ✗   │
│ Hotel Tax & Currency  │   ✓   │    ✗    │     ✗      │  ✗   │
│ Audit Trail Access    │   ✓   │    ✓    │     ✓      │  ✗   │
└───────────────────────┴───────┴─────────┴────────────┴──────┘
```

### Pre-Configured Staff Accounts

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| 👑 **Administrator** | System Administrator | `admin@hotel.com` | `Admin@123` |
| 👔 **Manager** | Operations Manager | `manager@hotel.com` | `Manager@123` |
| 💼 **Accountant** | Senior Accountant | `accountant@hotel.com` | `Accountant@123` |
| 🛎️ **Receptionist** | Front Desk Officer | `receptionist@hotel.com` | `Reception@123` |

*(Use the 1-click **Switch Role** buttons located in the top navigation bar to test each role).*

---

## 6. Operational Workflows (Step-by-Step)

### 6.1 Walk-In Guest Check-In
Used when a guest arrives without an advance reservation:
1. Click **+ Walk-In Check-In** from the top bar or Room Rack.
2. Select an existing guest profile or enter details for a new guest (Full Name, Phone, ID/Passport, Nationality).
3. Select an available room (only rooms with `Available` or `Inspected` status appear).
4. Specify stay duration (number of nights) and occupants (1 or 2).
5. Enter initial deposit payment amount and select payment method (Cash, Mobile Money, Card/POS, Bank Transfer).
6. Click **Check In Guest Now**.
   * *Under the hood*: In a single database transaction, the system creates the guest record, confirmed reservation, active stay, guest folio, posts room charge items, records deposit payment, and marks the room as **Occupied**.

### 6.2 Advance Reservations & Collision Prevention
1. Navigate to **Reservations** $\rightarrow$ Click **+ New Reservation**.
2. Select the guest profile.
3. Select check-in and check-out dates.
4. The system queries available rooms using the non-overlapping interval formula:
   $$\text{Collision Check}: \quad \text{RequestedCheckIn} < \text{ExistingCheckOut} \quad \land \quad \text{ExistingCheckIn} < \text{RequestedCheckOut}$$
5. Pick an available room. The agreed room rate is automatically locked in.
6. Enter optional deposit amount and click **Confirm & Lock Reservation**.

### 6.3 Standard Reservation Check-In
1. Navigate to **Dashboard** or **Reservations**.
2. Locate the confirmed arrival under **Today's Expected Arrivals**.
3. Click **Check In**.
4. Confirm guest count (1 or 2) and record any check-in balance payments.
5. Click **Complete Check-In & Hand Key**.
   * Room status immediately updates to **Occupied**.
   * An active stay and open folio are established.

### 6.4 Guest Folio Billing (Charges, Discounts, Taxes)
Every active stay has an open folio:
* **Posting Charges**:
  1. Click **Folio** on any occupied room card in the Room Rack or from the **Guest Folios** menu.
  2. Click **+ Post Charge**.
  3. Select Category: *Restaurant & Dining*, *Laundry Service*, *Beverage / Mini-Bar*, *Room Service*, or *Other*.
  4. Enter Description, Quantity, and Unit Price.
  5. The charge posts immediately to the ledger and increments the balance.
* **Authorized Discounts**:
  * Authorized staff (Manager/Accountant) can click **Apply Discount**, enter the credit amount and required manager justification notes.

### 6.5 Payment Processing Across Channels
Payments can be recorded at any point during the stay:
1. In the Folio modal, click **+ Record Payment**.
2. Enter Payment Amount.
3. Select Payment Method:
   * **Cash**
   * **Mobile Money (MTN / Airtel)**
   * **Credit / Debit Card (POS)**
   * **Bank Transfer**
4. Enter external transaction reference number (e.g. `MM-948201`).
5. Click **Record Payment**.
6. Click **Print Receipt** to generate a branded cashier receipt.

### 6.6 Check-Out & Settlement Process
1. Click **Check Out** on the active stay or occupied room.
2. The check-out screen verifies outstanding balance:
   $$\text{Balance} = \text{Total Charges} - (\text{Payments} + \text{Credits})$$
3. **If Balance > 0**:
   * Check-out is blocked until a settlement payment is recorded (or authorized manager override is provided).
4. **When Balance is 0**:
   * Click **Confirm Settlement & Check Out**.
   * **Automatic Lifecycle Trigger**:
     1. Stay is closed (`Completed`).
     2. Folio is locked (`Closed`).
     3. Room status changes to **Dirty** for housekeeping.
     4. Official **Tax Invoice** is generated with unique sequential invoice number (e.g. `INV-0001`).

### 6.7 Housekeeping Lifecycle Workflow
Housekeeping staff track room sanitization on the **Housekeeping Board**:

$$\text{Dirty (Checkout)} \xrightarrow{\text{Start Cleaning}} \text{Cleaning} \xrightarrow{\text{Finish Clean}} \text{Inspected} \xrightarrow{\text{Supervisor Approval}} \text{Available}$$

* **Dirty**: Room vacated by guest.
* **Cleaning**: Housekeeper assigned and working in room.
* **Inspected**: Linen, bathroom, and amenities inspected by supervisor.
* **Available**: Returned to front desk inventory for new bookings.
* **Maintenance / Out of Order**: Offline for engineering repairs; excluded from room availability searches.

---

## 7. Accounting, Expenses & Shift Reconciliation

### 7.1 Operating Statement & Revenue Streams
Navigate to **Revenue & Expenses** to view departmental breakdowns:
* **Room Revenue**: Direct accommodation income.
* **Restaurant & F&B**: Dining, breakfast, and room service.
* **Laundry & Services**: Laundry, dry cleaning, and amenities.
* **Net Operating Profit**: Gross Revenue minus Discounts minus Operating Expenses.

### 7.2 Expense Management
1. Click **+ Record Hotel Expense**.
2. Select Category: *Utilities*, *Food & Beverage (Market/Kitchen)*, *Maintenance & Repairs*, *Housekeeping Supplies*, *Staff Casual Wages*, or *Administrative*.
3. Enter amount, payment method, reference voucher number, and date.

### 7.3 Daily Shift Cashier Reconciliation
Ensures financial integrity at the end of each shift:
1. Click **⚖️ Shift Cash Reconciliation**.
2. Enter Opening Cash Float (e.g. `UGX 100,000`).
3. Enter Actual Physical Cash Counted in drawer.
4. The system calculates:
   $$\text{Expected Cash} = \text{Opening Float} + \text{Cash Collected} - \text{Cash Expenses Paid}$$
   $$\text{Cash Variance} = \text{Actual Cash Counted} - \text{Expected Cash}$$
5. If variance is $0$, status is marked **Balanced**; otherwise marked **Discrepancy** with required explanation notes.

---

## 8. Management Reports & Key Performance Indicators (KPIs)

Accessible under the **Operational Reports** menu:

### 8.1 Key Hospitality Metrics
* **Occupancy Rate %**:
  $$\text{Occupancy Rate} = \left( \frac{\text{Occupied Rooms}}{\text{Total Rooms (18)}} \right) \times 100$$
* **Average Daily Rate (ADR)**:
  $$\text{ADR} = \frac{\text{Total Room Revenue}}{\text{Occupied Rooms}}$$
* **Revenue per Available Room (RevPAR)**:
  $$\text{RevPAR} = \frac{\text{Total Room Revenue}}{\text{Total Available Rooms}} \quad \text{or} \quad \text{Occupancy Rate} \times \text{ADR}$$

### 8.2 Room Yield Performance Analysis
An 18-room comparative table detailing total completed stays and cumulative revenue generated per room. Supports 1-click **Export to CSV**.

---

## 9. System Administration, Settings & Audit Logs

### 9.1 User Administration (Admin Only)
* Create staff accounts under **User Accounts**.
* Assign roles: `admin`, `manager`, `accountant`, or `receptionist`.
* Activate or deactivate staff accounts.

### 9.2 Property Configuration (Admin Only)
Accessible under **Hotel Settings**:
* Commercial Hotel Name
* Operating Currency (default: `UGX`)
* VAT Tax Rate % (default: `18.0%`)
* Physical Address, Telephone, Email, and Tax ID (TIN)
* Standard Check-In (14:00) and Check-Out (11:00) hours

### 9.3 Immutable Audit Trail
Accessible under **Audit Trail**:
* Every sensitive action (login, room rate adjustment, booking, check-in, payment, refund, checkout) is permanently logged with user ID, name, action tag, old/new values, IP address, and timestamp.

---

## 10. Automated Testing & Business Rule Verification

The platform includes a dedicated automated test suite verifying core business rules:

```powershell
npm test
```

### Verified Test Matrix:
1. **`reservations.test.js`**: Confirms reservation creation, rate lock-in, date validation, and double-booking collision prevention.
2. **`pricing-history.test.js`**: Confirms rate immutability (changing base room price does not alter existing reservations).
3. **`checkin-checkout.test.js`**: Confirms room becomes Occupied upon check-in, blocks check-out with positive balance, and sets room to Dirty upon settlement.
4. **`billing-folio.test.js`**: Tests itemized charge posting, payment deductions, discount credits, and payment refund calculations.
5. **`housekeeping.test.js`**: Verifies progression through `Dirty` $\rightarrow$ `Cleaning` $\rightarrow$ `Inspected` $\rightarrow$ `Available`, and blocks setting an occupied room to available.
6. **`rbac.test.js`**: Confirms server-side permission enforcement for Administrator, Manager, Accountant, and Receptionist roles.
