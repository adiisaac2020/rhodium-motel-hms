# 🏨 Hotel Management System (HMS) — Real-World Hotel Operations Platform

A professional, production-oriented **Hotel Management System (HMS)** designed from the ground up to operate a real hotel. 

Built with operational accuracy, strict financial accountability, server-enforced Role-Based Access Control (RBAC), and immutable auditability.

---

## 📌 Key Architectural Highlights

* **18 Initial Rooms (Expandable to 50+)**:
  * Exactly **1 bed** per room.
  * Maximum occupancy strictly enforced at **2 guests** per room.
  * **Individual Room Pricing**: Attached to each room rather than generic room types (e.g., Room 101: UGX 80,000, Room 103: UGX 90,000, Room 104: UGX 100,000, Room 201: UGX 110,000, Room 301: UGX 140,000, Room 306: UGX 180,000).
  * **Pricing History Immutability**: Changing a room's current rate creates an archived audit record and attaches only to new bookings. Existing reservations and active stays strictly retain their agreed locked price.
* **Granular Role-Based Access Control (RBAC)**:
  * Server-side permission enforcement on every protected endpoint.
  * Dedicated interfaces tailored to **Administrator**, **Manager**, **Accountant**, and **Receptionist**.
  * 1-Click Role Switcher included in the UI header for testing and pair programming.
* **Complete Real-World Hotel Lifecycle**:
  $$\text{Guest Registration} \rightarrow \text{Reservation / Walk-In} \rightarrow \text{Check-In} \rightarrow \text{Active Stay} \rightarrow \text{Folio Charges} \rightarrow \text{Settlement} \rightarrow \text{Check-Out} \rightarrow \text{Dirty} \rightarrow \text{Housekeeping} \rightarrow \text{Available}$$
* **Guest Folio & Departmental Billing**:
  * Real-time formula: $\text{Charges} - \text{Payments} - \text{Credits} = \text{Balance}$.
  * Supports Room, Restaurant / F&B, Laundry, Room Service, VAT taxes, and authorized discounts.
  * Payment channels: **Cash**, **Mobile Money** (MTN / Airtel), **Card / POS**, **Bank Transfer**.
* **Zero-Balance Check-Out & Housekeeping Handover**:
  * Check-out is blocked if an unsettled balance exists (unless manager override is provided).
  * Checking out marks the room as **Dirty** and generates an official **Tax Invoice** and **Cashier Receipt** (printable and PDF-ready).
* **Housekeeping Kanban Cycle**:
  * $\text{Dirty} \rightarrow \text{Cleaning} \rightarrow \text{Inspected} \rightarrow \text{Available}$.
  * Maintenance / Out of Order rooms are excluded from room inventory.
* **Accounting & Shift Cashier Reconciliation**:
  * Daily shift cashier ledger with cash float tracking, payment channel totals, cash expense payouts, and automated variance calculation ($\text{Actual Count} - \text{Expected Cash}$).
* **Immutable Audit Trail**:
  * Every critical action (login, room rate adjustment, booking, check-in, payment, refund, checkout) is logged with user identity, timestamp, entity ID, old/new values, and IP address.

---

## 👥 Default User Roles & Demo Credentials

| Role | Name | Email | Password | Primary Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| 👑 **Administrator** | System Administrator | `admin@hotel.com` | `Admin@123` | Full system control, user accounts, system configuration, room creation, audit inspection. |
| 👔 **Manager** | Operations Manager | `manager@hotel.com` | `Manager@123` | Operational oversight, KPIs (Occupancy %, ADR, RevPAR), approvals, reports, room status. |
| 💼 **Accountant** | Senior Accountant | `accountant@hotel.com` | `Accountant@123` | Guest folios, payments, refunds, discounts, operating expenses, daily shift cashier reconciliation. |
| 🛎️ **Receptionist** | Front Desk Officer | `receptionist@hotel.com` | `Reception@123` | Room rack, guest registration, walk-in check-in, reservations, check-out, posting guest charges. |

> **Pro-Tip**: Use the **Switch Role** buttons located in the top-right header of the web interface to switch between all 4 roles with a single click.

---

## 🏢 Initial 18-Room Layout & Rates

| Room Number | Floor | Beds | Max Occupants | Current Rate / Night | Default Seed Status | Category / Description |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **101** | Floor 1 | 1 | 2 | UGX 80,000 | Available | Standard Room, Garden View |
| **102** | Floor 1 | 1 | 2 | UGX 80,000 | Available | Standard Room, Garden View |
| **103** | Floor 1 | 1 | 2 | UGX 90,000 | Available | Standard Plus Room, Quiet Corner |
| **104** | Floor 1 | 1 | 2 | UGX 100,000 | Occupied | Deluxe Single Ground (Grace Nakato) |
| **105** | Floor 1 | 1 | 2 | UGX 100,000 | Reserved | Deluxe Single Ground (Sarah Jenkins) |
| **106** | Floor 1 | 1 | 2 | UGX 100,000 | Dirty | Deluxe Single Ground (Awaiting Housekeeper) |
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

---

## 🚀 Quick Start Guide

### 1. Requirements
* **Node.js** (v18.0 or higher recommended)
* Zero external database servers required out of the box (built-in ACID transactional engine with WAL atomic file persistence).
* Standard SQL schema script `schema.sql` included for enterprise PostgreSQL / SQLite setups.

### 2. Installation
Open your terminal in this directory:
```bash
cd "C:\Users\Aniru Denis 256\.gemini\antigravity\scratch\hotel-management-system"
npm install
```

### 3. Start the Server
```bash
npm start
```
The server will boot up at **`http://localhost:3000`** and automatically seed the 18 rooms, 4 staff roles, sample guests, in-house stays, and expenses.

### 4. Run Automated Test Suite
To verify business integrity, collision detection, and pricing immutability:
```bash
npm test
```

---

## 🧪 Automated Tests Overview

The automated test runner (`npm test`) runs comprehensive suites with zero external test framework overhead:
1. **`reservations.test.js`**:
   * Creates reservations and verifies agreed rate lock-in.
   * **Collision Prevention**: Confirms overlapping bookings on the same room are strictly rejected.
   * **Occupancy Rules**: Rejects bookings exceeding 2 guests.
   * **Date Validation**: Ensures check-out date is strictly after check-in date.
2. **`pricing-history.test.js`**:
   * Increases room rate and verifies that existing reservations retain the original agreed rate.
   * Checks that all price adjustments are recorded in `room_rate_history` with the author and reason.
3. **`checkin-checkout.test.js`**:
   * Tests check-in workflow converting reservation to active stay and marking room `Occupied`.
   * Verifies that check-out is **blocked** if an unsettled balance exists.
   * Verifies that full payment check-out completes the stay and transitions room to **`Dirty`**.
   * Validates Walk-In check-in.
4. **`billing-folio.test.js`**:
   * Tests posting departmental charges (Restaurant, Laundry).
   * Tests recording payments across payment channels.
   * Tests authorized discount credits.
   * Tests payment refund processing and balance restoration.
5. **`housekeeping.test.js`**:
   * Verifies status progression: `Dirty` $\rightarrow$ `Cleaning` $\rightarrow$ `Inspected` $\rightarrow$ `Available`.
   * Prevents marking an occupied room as available without checking out.
   * Confirms maintenance rooms are excluded from available room searches.
6. **`rbac.test.js`**:
   * Tests server-side permission checks for Admin, Manager, Accountant, and Receptionist.

---

## 🗄️ Relational Database Schema

The database design strictly adheres to third normal form (3NF) and supports enterprise SQL migrations. See [`schema.sql`](file:///C:/Users/Aniru%20Denis%20256/.gemini/antigravity/scratch/hotel-management-system/schema.sql) for:
* `users`, `roles`, `permissions`, `role_permissions`
* `rooms`, `room_rate_history`, `room_status_history`
* `guests`, `reservations`, `stays`
* `folios`, `folio_items`, `payments`, `refunds`, `invoices`
* `expenses`, `daily_reconciliations`
* `audit_logs`, `system_settings`

---

## 📄 License & Ownership

Developed for commercial hotel operations. Open-source under the MIT License.
