const express = require('express');
const cors = require('cors');
const path = require('path');

// Middlewares
const { authenticate } = require('./middleware/auth');
const { requireRole, requirePermission } = require('./middleware/rbac');
const { PERMISSIONS } = require('./config/permissions');
const { errorHandler } = require('./middleware/errorHandler');
const { requestLogger } = require('./middleware/requestLogger');

// Controllers
const authController = require('./modules/auth/auth.controller');
const usersController = require('./modules/users/users.controller');
const roomsController = require('./modules/rooms/rooms.controller');
const guestsController = require('./modules/guests/guests.controller');
const reservationsController = require('./modules/reservations/reservations.controller');
const frontOfficeController = require('./modules/frontoffice/frontoffice.controller');
const billingController = require('./modules/billing/billing.controller');
const invoicesController = require('./modules/invoices/invoices.controller');
const accountingController = require('./modules/accounting/accounting.controller');
const reportsController = require('./modules/reports/reports.controller');
const auditController = require('./modules/audit/audit.controller');
const settingsController = require('./modules/settings/settings.controller');
const notificationsController = require('./modules/notifications/notifications.controller');

const app = express();

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Static Frontend Assets
app.use(express.static(path.join(__dirname, 'public')));

// ----------------------------------------------------------------------------
// API ROUTING
// ----------------------------------------------------------------------------
const api = express.Router();

// 1. Authentication (Public + Protected)
api.post('/auth/login', (req, res, next) => authController.login(req, res, next));
api.post('/auth/reset-password', (req, res, next) => authController.resetPassword(req, res, next));
api.post('/auth/change-password', authenticate, (req, res, next) => authController.changePassword(req, res, next));
api.get('/auth/me', authenticate, (req, res, next) => authController.me(req, res, next));
api.post('/auth/logout', authenticate, (req, res) => authController.logout(req, res));

// 2. Users (Admin Only)
api.get('/users', authenticate, requireRole('admin'), (req, res, next) => usersController.getAllUsers(req, res, next));
api.get('/users/:id', authenticate, requireRole('admin'), (req, res, next) => usersController.getUserById(req, res, next));
api.post('/users', authenticate, requireRole('admin'), (req, res, next) => usersController.createUser(req, res, next));
api.put('/users/:id', authenticate, requireRole('admin'), (req, res, next) => usersController.updateUser(req, res, next));

// 3. Rooms & Rates
api.get('/rooms', authenticate, requirePermission(PERMISSIONS.ROOMS_VIEW), (req, res, next) => roomsController.getAllRooms(req, res, next));
api.get('/rooms/availability', authenticate, requirePermission(PERMISSIONS.ROOMS_VIEW), (req, res, next) => roomsController.checkAvailability(req, res, next));
api.get('/rooms/:id', authenticate, requirePermission(PERMISSIONS.ROOMS_VIEW), (req, res, next) => roomsController.getRoomById(req, res, next));
api.get('/rooms/:id/rate-history', authenticate, requirePermission(PERMISSIONS.ROOMS_VIEW), (req, res, next) => roomsController.getRateHistory(req, res, next));
api.get('/rooms/:id/status-history', authenticate, requirePermission(PERMISSIONS.ROOMS_VIEW), (req, res, next) => roomsController.getStatusHistory(req, res, next));
api.post('/rooms', authenticate, requirePermission(PERMISSIONS.ROOMS_CREATE), (req, res, next) => roomsController.createRoom(req, res, next));
api.put('/rooms/:id', authenticate, requirePermission(PERMISSIONS.ROOMS_EDIT), (req, res, next) => roomsController.updateRoom(req, res, next));
api.patch('/rooms/:id/price', authenticate, requirePermission(PERMISSIONS.ROOMS_RATE_CHANGE), (req, res, next) => roomsController.updatePrice(req, res, next));
api.patch('/rooms/:id/status', authenticate, requirePermission(PERMISSIONS.ROOMS_STATUS_CHANGE), (req, res, next) => roomsController.updateStatus(req, res, next));

// 4. Guests
api.get('/guests', authenticate, requirePermission(PERMISSIONS.GUESTS_VIEW), (req, res, next) => guestsController.getAllGuests(req, res, next));
api.get('/guests/:id', authenticate, requirePermission(PERMISSIONS.GUESTS_VIEW), (req, res, next) => guestsController.getGuestById(req, res, next));
api.post('/guests', authenticate, requirePermission(PERMISSIONS.GUESTS_CREATE), (req, res, next) => guestsController.createGuest(req, res, next));
api.put('/guests/:id', authenticate, requirePermission(PERMISSIONS.GUESTS_EDIT), (req, res, next) => guestsController.updateGuest(req, res, next));

// 5. Reservations
api.get('/reservations', authenticate, requirePermission(PERMISSIONS.RESERVATIONS_VIEW), (req, res, next) => reservationsController.getAllReservations(req, res, next));
api.get('/reservations/:id', authenticate, requirePermission(PERMISSIONS.RESERVATIONS_VIEW), (req, res, next) => reservationsController.getReservationById(req, res, next));
api.post('/reservations', authenticate, requirePermission(PERMISSIONS.RESERVATIONS_CREATE), (req, res, next) => reservationsController.createReservation(req, res, next));
api.patch('/reservations/:id/cancel', authenticate, requirePermission(PERMISSIONS.RESERVATIONS_CANCEL), (req, res, next) => reservationsController.cancelReservation(req, res, next));

// 6. Front Office (Walk-in, Check-in, Check-out, Stays)
api.get('/frontoffice/stays', authenticate, requirePermission(PERMISSIONS.FOLIOS_VIEW), (req, res, next) => frontOfficeController.getActiveStays(req, res, next));
api.post('/frontoffice/checkin', authenticate, requirePermission(PERMISSIONS.FRONTOFFICE_CHECKIN), (req, res, next) => frontOfficeController.checkIn(req, res, next));
api.post('/frontoffice/walkin', authenticate, requirePermission(PERMISSIONS.FRONTOFFICE_WALKIN), (req, res, next) => frontOfficeController.walkIn(req, res, next));
api.post('/frontoffice/checkout/:id', authenticate, requirePermission(PERMISSIONS.FRONTOFFICE_CHECKOUT), (req, res, next) => frontOfficeController.checkOut(req, res, next));

// 7. Billing & Folios
api.get('/billing/folios', authenticate, requirePermission(PERMISSIONS.FOLIOS_VIEW), (req, res, next) => billingController.getAllFolios(req, res, next));
api.get('/billing/folios/:id', authenticate, requirePermission(PERMISSIONS.FOLIOS_VIEW), (req, res, next) => billingController.getFolioById(req, res, next));
api.post('/billing/folios/:id/charges', authenticate, requirePermission(PERMISSIONS.FOLIOS_ADD_CHARGE), (req, res, next) => billingController.addCharge(req, res, next));
api.post('/billing/folios/:id/payments', authenticate, requirePermission(PERMISSIONS.FOLIOS_ADD_PAYMENT), (req, res, next) => billingController.addPayment(req, res, next));
api.post('/billing/folios/:id/discounts', authenticate, requirePermission(PERMISSIONS.FOLIOS_DISCOUNT), (req, res, next) => billingController.applyDiscount(req, res, next));
api.post('/billing/payments/:paymentId/refunds', authenticate, requirePermission(PERMISSIONS.FOLIOS_REFUND), (req, res, next) => billingController.processRefund(req, res, next));

// 8. Invoices & Receipts
api.get('/invoices', authenticate, requirePermission(PERMISSIONS.INVOICES_VIEW), (req, res, next) => invoicesController.getAllInvoices(req, res, next));
api.get('/invoices/:id', authenticate, requirePermission(PERMISSIONS.INVOICES_VIEW), (req, res, next) => invoicesController.getInvoiceById(req, res, next));
api.get('/invoices/receipts/:paymentId', authenticate, requirePermission(PERMISSIONS.INVOICES_VIEW), (req, res, next) => invoicesController.getReceipt(req, res, next));

// 9. Accounting & Expenses
api.get('/accounting/summary', authenticate, requirePermission(PERMISSIONS.ACCOUNTING_VIEW), (req, res, next) => accountingController.getSummary(req, res, next));
api.get('/accounting/expenses', authenticate, requirePermission(PERMISSIONS.ACCOUNTING_EXPENSES), (req, res, next) => accountingController.getExpenses(req, res, next));
api.post('/accounting/expenses', authenticate, requirePermission(PERMISSIONS.ACCOUNTING_EXPENSES), (req, res, next) => accountingController.createExpense(req, res, next));
api.get('/accounting/reconciliations', authenticate, requirePermission(PERMISSIONS.ACCOUNTING_RECONCILIATION), (req, res, next) => accountingController.getReconciliations(req, res, next));
api.post('/accounting/reconciliations', authenticate, requirePermission(PERMISSIONS.ACCOUNTING_RECONCILIATION), (req, res, next) => accountingController.submitReconciliation(req, res, next));

// 10. Reports
api.get('/reports/daily', authenticate, requirePermission(PERMISSIONS.REPORTS_VIEW), (req, res, next) => reportsController.getDailyReport(req, res, next));
api.get('/reports/kpi', authenticate, requirePermission(PERMISSIONS.REPORTS_VIEW), (req, res, next) => reportsController.getManagementKPI(req, res, next));

// 11. Audit Logs
api.get('/audit', authenticate, requirePermission(PERMISSIONS.AUDIT_VIEW), (req, res, next) => auditController.getLogs(req, res, next));

// 12. Settings
api.get('/settings', authenticate, (req, res, next) => settingsController.getSettings(req, res, next));
api.put('/settings', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), (req, res, next) => settingsController.updateSettings(req, res, next));

// 13. Notifications & Guest Alerts (SMS, Email, Checkout Reminders)
api.get('/notifications/due-checkouts', authenticate, (req, res, next) => notificationsController.getDueCheckouts(req, res, next));
api.post('/notifications/checkout-alert', authenticate, (req, res, next) => notificationsController.sendCheckoutAlert(req, res, next));
api.post('/notifications/checkout-alert-all', authenticate, (req, res, next) => notificationsController.sendCheckoutAlertAll(req, res, next));
api.post('/notifications/receipt', authenticate, (req, res, next) => notificationsController.sendReceiptNotification(req, res, next));
api.post('/notifications/reservation', authenticate, (req, res, next) => notificationsController.sendReservationNotification(req, res, next));
api.post('/notifications/invoice', authenticate, (req, res, next) => notificationsController.sendInvoiceNotification(req, res, next));
api.get('/notifications/history', authenticate, (req, res, next) => notificationsController.getHistory(req, res, next));

// Mount API router
app.use('/api', api);

// SPA Fallback - Serve index.html for all frontend page navigation
app.get('*', (req, res, next) => {
  if (req.originalUrl.startsWith('/api/')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Centralized Operational Error Handler
app.use(errorHandler);

module.exports = app;
