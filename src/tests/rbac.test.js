const assert = require('assert');
const { hasPermission, PERMISSIONS } = require('../config/permissions');

module.exports = {
  name: 'Role-Based Access Control (RBAC) Enforcement',
  tests: [
    {
      description: 'Administrator role has unrestricted access across all system privileges',
      fn: () => {
        assert.strictEqual(hasPermission('admin', PERMISSIONS.USERS_MANAGE), true);
        assert.strictEqual(hasPermission('admin', PERMISSIONS.SETTINGS_MANAGE), true);
        assert.strictEqual(hasPermission('admin', PERMISSIONS.ROOMS_CREATE), true);
        assert.strictEqual(hasPermission('admin', PERMISSIONS.ACCOUNTING_EXPENSES), true);
        assert.strictEqual(hasPermission('admin', PERMISSIONS.FOLIOS_REFUND), true);
      }
    },
    {
      description: 'Receptionist has front desk operations access but is barred from user administration and system settings',
      fn: () => {
        // Allowed front desk operations
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.FRONTOFFICE_CHECKIN), true);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.FRONTOFFICE_WALKIN), true);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.FOLIOS_ADD_PAYMENT), true);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.RESERVATIONS_CREATE), true);

        // Barred administrative & accounting operations
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.USERS_MANAGE), false);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.SETTINGS_MANAGE), false);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.ROOMS_CREATE), false);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.ROOMS_DELETE), false);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.ACCOUNTING_EXPENSES), false);
        assert.strictEqual(hasPermission('receptionist', PERMISSIONS.FOLIOS_REFUND), false);
      }
    },
    {
      description: 'Accountant has financial ledger access but cannot manage system users or room architectural config',
      fn: () => {
        // Allowed accounting operations
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.ACCOUNTING_VIEW), true);
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.ACCOUNTING_EXPENSES), true);
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.ACCOUNTING_RECONCILIATION), true);
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.FOLIOS_REFUND), true);
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.FOLIOS_DISCOUNT), true);

        // Barred from admin & room creation
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.USERS_MANAGE), false);
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.SETTINGS_MANAGE), false);
        assert.strictEqual(hasPermission('accountant', PERMISSIONS.ROOMS_CREATE), false);
      }
    },
    {
      description: 'Manager has operational oversight but is excluded from sensitive security & user configuration',
      fn: () => {
        // Allowed operational & financial oversight
        assert.strictEqual(hasPermission('manager', PERMISSIONS.ROOMS_EDIT), true);
        assert.strictEqual(hasPermission('manager', PERMISSIONS.RESERVATIONS_APPROVE), true);
        assert.strictEqual(hasPermission('manager', PERMISSIONS.REPORTS_VIEW), true);
        assert.strictEqual(hasPermission('manager', PERMISSIONS.ACCOUNTING_VIEW), true);

        // Excluded from system security configuration
        assert.strictEqual(hasPermission('manager', PERMISSIONS.USERS_MANAGE), false);
        assert.strictEqual(hasPermission('manager', PERMISSIONS.SETTINGS_MANAGE), false);
      }
    }
  ]
};
