/**
 * Accounting, Expenses, and Cashier Shift Reconciliation Component
 */

const accountingComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading accounting and expenses...</div>';

    try {
      const [summaryRes, expensesRes] = await Promise.all([
        api.get('/accounting/summary'),
        api.get('/accounting/expenses')
      ]);

      const acc = summaryRes.data;
      const expenses = expensesRes.data;

      const rev = acc.revenue;

      const html = `
        <div class="view-header">
          <div>
            <h2>Financial Ledger & Operating Expenses</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage hotel revenue streams, operating costs, and daily reconciliation</p>
          </div>
          <div class="view-actions">
            <button class="btn btn-primary" onclick="openExpenseModal()">+ Record Hotel Expense</button>
            <button class="btn btn-secondary" onclick="openReconciliationModal()">⚖️ Shift Cash Reconciliation</button>
          </div>
        </div>

        <!-- Revenue Categorization Grid -->
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-header">
              <span class="stat-title">Room Revenue</span>
              <span class="stat-icon">🛏️</span>
            </div>
            <div class="stat-value" style="color: #1e3a8a;">${state.formatMoney(rev.room_revenue)}</div>
            <div class="stat-subtext">Direct accommodation income</div>
          </div>

          <div class="stat-card">
            <div class="stat-header">
              <span class="stat-title">Restaurant & F&B</span>
              <span class="stat-icon">🍲</span>
            </div>
            <div class="stat-value" style="color: var(--accent);">${state.formatMoney(rev.restaurant_revenue)}</div>
            <div class="stat-subtext">Food, beverage & dining</div>
          </div>

          <div class="stat-card">
            <div class="stat-header">
              <span class="stat-title">Laundry & Other</span>
              <span class="stat-icon">👔</span>
            </div>
            <div class="stat-value" style="color: var(--info);">${state.formatMoney(rev.laundry_revenue + rev.other_revenue)}</div>
            <div class="stat-subtext">Valet & supplementary services</div>
          </div>

          <div class="stat-card">
            <div class="stat-header">
              <span class="stat-title">Net Operating Profit</span>
              <span class="stat-icon">💹</span>
            </div>
            <div class="stat-value" style="color: ${acc.net_operating_profit >= 0 ? 'var(--success)' : 'var(--danger)'};">
              ${state.formatMoney(acc.net_operating_profit)}
            </div>
            <div class="stat-subtext">Net revenue minus operating expenses</div>
          </div>
        </div>

        <!-- Expenses Ledger Table -->
        <div class="table-card">
          <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
            <strong style="font-size: 15px;">Operational Expense Register</strong>
            <span style="font-weight: 700; color: var(--danger);">Total: ${state.formatMoney(acc.expenses.total_expenses)}</span>
          </div>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Voucher #</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Recorded By</th>
                </tr>
              </thead>
              <tbody>
                ${expenses.length === 0 ? '<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No expenses recorded yet.</td></tr>' : ''}
                ${expenses.map(e => `
                  <tr>
                    <td><strong>${e.expense_number}</strong></td>
                    <td>${e.expense_date}</td>
                    <td><span class="room-status-badge badge-Cleaning">${e.category}</span></td>
                    <td>${e.description}</td>
                    <td><strong style="color: var(--danger);">${state.formatMoney(e.amount)}</strong></td>
                    <td>${e.payment_method}</td>
                    <td style="font-size: 12px; color: var(--text-secondary);">${e.reference_number || '—'}</td>
                    <td>${e.recorded_by_name}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${err.message}</div>`;
    }
  }
};
