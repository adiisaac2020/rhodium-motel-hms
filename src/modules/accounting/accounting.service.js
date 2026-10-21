const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const { AppError } = require('../../middleware/errorHandler');

class AccountingService {
  /**
   * Get revenue breakdown by category and overall financial summary
   */
  getFinancialSummary({ fromDate, toDate } = {}) {
    const today = new Date().toISOString().split('T')[0];
    const startDate = fromDate || '2000-01-01';
    const endDate = toDate || today;

    // Retrieve all folio items in date range
    const items = db.find('folio_items', i => {
      const d = i.created_at.split('T')[0];
      return d >= startDate && d <= endDate;
    });

    let roomRevenue = 0;
    let restaurantRevenue = 0;
    let laundryRevenue = 0;
    let otherRevenue = 0;
    let discountsGiven = 0;
    let taxCollected = 0;

    items.forEach(item => {
      const amt = parseFloat(item.total_amount) || 0;
      switch (item.category) {
        case 'Room':
          roomRevenue += amt;
          break;
        case 'Restaurant':
        case 'Beverage':
        case 'Room Service':
          restaurantRevenue += amt;
          break;
        case 'Laundry':
          laundryRevenue += amt;
          break;
        case 'Discount':
          discountsGiven += Math.abs(amt);
          break;
        case 'Tax':
          taxCollected += amt;
          break;
        default:
          otherRevenue += amt;
          break;
      }
    });

    const totalGrossRevenue = roomRevenue + restaurantRevenue + laundryRevenue + otherRevenue;
    const netRevenue = totalGrossRevenue - discountsGiven;

    // Payments received in range
    const payments = db.find('payments', p => {
      const d = p.created_at.split('T')[0];
      return p.status === 'Completed' && d >= startDate && d <= endDate;
    });

    const paymentsByMethod = {
      Cash: 0,
      'Mobile Money': 0,
      'Bank Transfer': 0,
      'Card/POS': 0,
      Other: 0
    };

    let totalPaymentsReceived = 0;
    payments.forEach(p => {
      const amt = parseFloat(p.amount) || 0;
      totalPaymentsReceived += amt;
      const method = p.payment_method || 'Other';
      paymentsByMethod[method] = (paymentsByMethod[method] || 0) + amt;
    });

    // Expenses in range
    const expenses = db.find('expenses', e => {
      return e.expense_date >= startDate && e.expense_date <= endDate;
    });

    let totalExpenses = 0;
    const expensesByCategory = {};
    expenses.forEach(e => {
      const amt = parseFloat(e.amount) || 0;
      totalExpenses += amt;
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + amt;
    });

    // Outstanding guest balances
    const folios = db.find('folios');
    const totalOutstandingBalance = folios.reduce((sum, f) => sum + (parseFloat(f.balance) || 0), 0);
    const openFoliosCount = folios.filter(f => f.status === 'Open').length;

    return {
      period: { fromDate: startDate, toDate: endDate },
      revenue: {
        room_revenue: roomRevenue,
        restaurant_revenue: restaurantRevenue,
        laundry_revenue: laundryRevenue,
        other_revenue: otherRevenue,
        total_gross_revenue: totalGrossRevenue,
        discounts_given: discountsGiven,
        tax_collected: taxCollected,
        net_revenue: netRevenue
      },
      payments: {
        total_collected: totalPaymentsReceived,
        breakdown_by_method: paymentsByMethod
      },
      expenses: {
        total_expenses: totalExpenses,
        breakdown_by_category: expensesByCategory
      },
      balances: {
        total_outstanding_balances: totalOutstandingBalance,
        open_folios_count: openFoliosCount
      },
      net_operating_profit: netRevenue - totalExpenses
    };
  }

  // Expense Management
  getAllExpenses({ category, fromDate, toDate } = {}) {
    let expenses = db.find('expenses', e => {
      if (category && e.category !== category) return false;
      if (fromDate && e.expense_date < fromDate) return false;
      if (toDate && e.expense_date > toDate) return false;
      return true;
    });

    return expenses.map(e => {
      const user = db.findById('users', e.recorded_by_user_id);
      return {
        ...e,
        recorded_by_name: user ? user.name : 'Staff'
      };
    }).sort((a, b) => new Date(b.expense_date) - new Date(a.expense_date));
  }

  createExpense(data, currentUser, { ipAddress, userAgent } = {}) {
    const { category, description, amount, payment_method = 'Cash', reference_number, expense_date } = data;

    if (!category || !description || !amount) {
      throw new AppError('Category, description, and amount are required.', 400, 'VALIDATION_ERROR');
    }

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      throw new AppError('Expense amount must be a positive number.', 400, 'INVALID_AMOUNT');
    }

    return db.transaction(() => {
      const count = db.count('expenses') + 1;
      const expenseNumber = db.generateCode('EXP', count, 4);

      const expense = db.insert('expenses', {
        expense_number: expenseNumber,
        category,
        description,
        amount: amt,
        payment_method,
        reference_number: reference_number || '',
        recorded_by_user_id: currentUser.id,
        expense_date: expense_date || new Date().toISOString().split('T')[0]
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'EXPENSE_RECORDED',
        entity: 'expenses',
        entityId: expense.id,
        newValue: { expenseNumber, category, amount: amt, description },
        ipAddress,
        userAgent
      });

      return expense;
    });
  }

  // Daily Cashier Reconciliation
  getReconciliations() {
    const recons = db.find('daily_reconciliations');
    return recons.map(r => {
      const user = db.findById('users', r.cashier_user_id);
      return {
        ...r,
        cashier_name: user ? user.name : 'Unknown'
      };
    }).sort((a, b) => new Date(b.reconciliation_date) - new Date(a.reconciliation_date));
  }

  submitDailyReconciliation(data, currentUser, { ipAddress, userAgent } = {}) {
    const {
      reconciliation_date,
      shift = 'Day Shift',
      opening_cash = 0,
      actual_cash_counted,
      notes = ''
    } = data;

    const reconDate = reconciliation_date || new Date().toISOString().split('T')[0];
    const actualCash = parseFloat(actual_cash_counted);
    if (isNaN(actualCash) || actualCash < 0) {
      throw new AppError('Actual cash counted must be a valid non-negative amount.', 400, 'INVALID_AMOUNT');
    }

    // Auto-calculate collections for that day
    const paymentsOnDay = db.find('payments', p => {
      return p.status === 'Completed' && p.created_at.split('T')[0] === reconDate;
    });

    let cashCollected = 0;
    let mmCollected = 0;
    let cardCollected = 0;
    let bankCollected = 0;

    paymentsOnDay.forEach(p => {
      const amt = parseFloat(p.amount) || 0;
      if (p.payment_method === 'Cash') cashCollected += amt;
      else if (p.payment_method === 'Mobile Money') mmCollected += amt;
      else if (p.payment_method === 'Card/POS') cardCollected += amt;
      else if (p.payment_method === 'Bank Transfer') bankCollected += amt;
    });

    // Cash expenses paid out on that day
    const cashExpenses = db.find('expenses', e => {
      return e.expense_date === reconDate && e.payment_method === 'Cash';
    });
    const cashExpensesPaid = cashExpenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

    const openCash = parseFloat(opening_cash) || 0;
    const expectedCashOnHand = Math.round((openCash + cashCollected - cashExpensesPaid) * 100) / 100;
    const cashVariance = Math.round((actualCash - expectedCashOnHand) * 100) / 100;
    const status = Math.abs(cashVariance) < 0.01 ? 'Balanced' : 'Discrepancy';

    const reconciliation = db.insert('daily_reconciliations', {
      reconciliation_date: reconDate,
      cashier_user_id: currentUser.id,
      shift,
      opening_cash: openCash,
      cash_collected: cashCollected,
      mobile_money_collected: mmCollected,
      card_collected: cardCollected,
      bank_collected: bankCollected,
      expenses_paid: cashExpensesPaid,
      expected_cash_on_hand: expectedCashOnHand,
      actual_cash_counted: actualCash,
      cash_variance: cashVariance,
      notes: notes || '',
      status
    });

    auditService.log({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'DAILY_RECONCILIATION_SUBMITTED',
      entity: 'daily_reconciliations',
      entityId: reconciliation.id,
      newValue: { reconDate, expectedCashOnHand, actualCash, cashVariance, status },
      ipAddress,
      userAgent
    });

    return reconciliation;
  }
}

module.exports = new AccountingService();
