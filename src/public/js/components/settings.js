/**
 * Hotel System Configuration & Settings Component
 */

const settingsComponent = {
  async render(container) {
    container.innerHTML = '<div style="padding: 20px; text-align: center;">Loading system settings...</div>';

    try {
      const res = await api.get('/settings');
      const s = res.data;

      const isAdmin = state.currentUser.role === 'admin';

      const html = `
        <div class="view-header">
          <div>
            <h2>System & Property Configuration</h2>
            <p style="color: var(--text-secondary); font-size: 13px;">Manage hotel profile, tax rates, operating currency, and front desk rules</p>
          </div>
          ${isAdmin ? `<button class="btn btn-primary" id="btn-save-settings">Save Changes</button>` : ''}
        </div>

        <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 24px;">
          <div class="table-card" style="padding: 24px;">
            <form id="settings-form">
              <h3 style="font-size: 15px; margin-bottom: 16px; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                Property Profile & Invoicing
              </h3>

              <div class="form-group">
                <label>Hotel Commercial Business Name</label>
                <input type="text" class="form-control" name="hotel_name" value="${s.hotel_name}" ${!isAdmin ? 'disabled' : ''} required>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Operating Currency Code</label>
                  <input type="text" class="form-control" name="hotel_currency" value="${s.hotel_currency}" ${!isAdmin ? 'disabled' : ''} required>
                </div>
                <div class="form-group">
                  <label>Currency Display Symbol</label>
                  <input type="text" class="form-control" name="hotel_currency_symbol" value="${s.hotel_currency_symbol}" ${!isAdmin ? 'disabled' : ''} required>
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Value Added Tax (VAT) %</label>
                  <input type="number" step="0.1" class="form-control" name="hotel_tax_rate" value="${s.hotel_tax_rate}" ${!isAdmin ? 'disabled' : ''} required>
                </div>
                <div class="form-group">
                  <label>Tax Identification Number (TIN)</label>
                  <input type="text" class="form-control" name="hotel_tax_id" value="${s.hotel_tax_id || ''}" ${!isAdmin ? 'disabled' : ''}>
                </div>
              </div>

              <div class="form-group">
                <label>Physical Address (Printed on Invoices)</label>
                <input type="text" class="form-control" name="hotel_address" value="${s.hotel_address}" ${!isAdmin ? 'disabled' : ''}>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Front Desk Telephone</label>
                  <input type="text" class="form-control" name="hotel_phone" value="${s.hotel_phone}" ${!isAdmin ? 'disabled' : ''}>
                </div>
                <div class="form-group">
                  <label>Official Email</label>
                  <input type="email" class="form-control" name="hotel_email" value="${s.hotel_email}" ${!isAdmin ? 'disabled' : ''}>
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Default Check-in Time</label>
                  <input type="time" class="form-control" name="check_in_time" value="${s.check_in_time}" ${!isAdmin ? 'disabled' : ''}>
                </div>
                <div class="form-group">
                  <label>Default Check-out Time</label>
                  <input type="time" class="form-control" name="check_out_time" value="${s.check_out_time}" ${!isAdmin ? 'disabled' : ''}>
                </div>
              </div>
            </form>
          </div>

          <!-- Configuration Information Card -->
          <div>
            <div class="table-card" style="padding: 20px;">
              <h4 style="margin-bottom: 10px;">Security & Operational Notice</h4>
              <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 12px;">
                Changes made to the hotel currency or tax rate apply to new reservations and future stays.
              </p>
              <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 12px;">
                Existing locked reservations and active guest folios maintain their historical rates and calculations.
              </p>
              <div style="background: #f1f5f9; padding: 12px; border-radius: var(--radius); font-size: 12px;">
                <strong>RBAC Policy:</strong> Only the Administrator can modify property configuration and system parameters.
              </div>
            </div>
          </div>
        </div>
      `;

      container.innerHTML = html;

      const saveBtn = container.querySelector('#btn-save-settings');
      if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
          const form = container.querySelector('#settings-form');
          const formData = new FormData(form);
          const payload = Object.fromEntries(formData.entries());

          try {
            await api.put('/settings', payload);
            await state.loadSettings();
            showToast('Hotel settings updated successfully!', 'success');
          } catch (e) {
            // Handled
          }
        });
      }
    } catch (err) {
      container.innerHTML = `<div class="stat-card" style="color: red;">Error: ${err.message}</div>`;
    }
  }
};
