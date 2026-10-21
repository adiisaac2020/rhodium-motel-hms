const assert = require('assert');
const db = require('../database/db');
const billingService = require('../modules/billing/billing.service');

const accountantUser = db.findOne('users', u => u.role === 'accountant');
const managerUser = db.findOne('users', u => u.role === 'manager');

module.exports = {
  name: 'Billing & Guest Folio Calculations',
  tests: [
    {
      description: 'Accurately posts additional departmental charges and updates balance',
      fn: () => {
        // Find open folio (e.g. folio for room 104 or room 205)
        const openFolio = db.findOne('folios', f => f.status === 'Open');
        assert.ok(openFolio, 'Must have an open folio');

        const initialBalance = openFolio.balance;
        const initialCharges = openFolio.total_charges;

        // Add Restaurant Charge
        const resResult = billingService.addCharge(
          openFolio.id,
          {
            category: 'Restaurant',
            description: 'Room Service Dinner: Steak & Red Wine',
            quantity: 1,
            unit_price: 45000
          },
          accountantUser
        );

        assert.strictEqual(resResult.folio.total_charges, initialCharges + 45000);
        assert.strictEqual(resResult.folio.balance, initialBalance + 45000);
      }
    },
    {
      description: 'Records payment and immediately deducts from outstanding balance',
      fn: () => {
        const openFolio = db.findOne('folios', f => f.status === 'Open');
        const initialBalance = openFolio.balance;
        const initialPayments = openFolio.total_payments;

        const payResult = billingService.addPayment(
          openFolio.id,
          {
            amount: 30000,
            payment_method: 'Mobile Money',
            reference_number: 'MM-TEST-PAY-01'
          },
          accountantUser
        );

        assert.strictEqual(payResult.folio.total_payments, initialPayments + 30000);
        assert.strictEqual(payResult.folio.balance, initialBalance - 30000);
      }
    },
    {
      description: 'Applies authorized discount as credit to reduce balance',
      fn: () => {
        const openFolio = db.findOne('folios', f => f.status === 'Open');
        const initialBalance = openFolio.balance;

        const updatedFolio = billingService.applyDiscount(
          openFolio.id,
          {
            amount: 10000,
            reason: 'Manager goodwill discount for slight delay'
          },
          managerUser
        );

        assert.strictEqual(updatedFolio.balance, initialBalance - 10000);
      }
    },
    {
      description: 'Processes payment refund, updating payment record and restoring balance',
      fn: () => {
        const openFolio = db.findOne('folios', f => f.status === 'Open');
        const payment = db.findOne('payments', p => p.folio_id === openFolio.id && p.status === 'Completed');
        assert.ok(payment, 'Completed payment must exist');

        const initialBalance = openFolio.balance;
        const refundAmt = Math.min(10000, payment.amount);

        const refundResult = billingService.processRefund(
          payment.id,
          {
            amount: refundAmt,
            reason: 'Customer billing correction'
          },
          accountantUser
        );

        assert.strictEqual(refundResult.refund.amount, refundAmt);
        assert.strictEqual(refundResult.folio.balance, initialBalance + refundAmt);
      }
    }
  ]
};
