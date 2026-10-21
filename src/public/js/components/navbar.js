/**
 * Sidebar Navigation Component
 * Dynamically filters navigation sections based on server-verified permissions
 */

const navbarComponent = {
  render() {
    const nav = document.getElementById('sidebar-nav');
    if (!nav) return;

    const sections = [
      {
        title: 'Overview',
        items: [
          { route: 'dashboard', label: 'Dashboard', icon: '📊', visible: true }
        ]
      },
      {
        title: 'Front Office',
        items: [
          { route: 'room-rack', label: 'Room Matrix (18)', icon: '🏨', visible: state.hasPermission('rooms:view') },
          { route: 'reservations', label: 'Reservations', icon: '📅', visible: state.hasPermission('reservations:view') },
          { route: 'guests', label: 'Guest Directory', icon: '👥', visible: state.hasPermission('guests:view') },
          { route: 'stays', label: 'Active In-House Stays', icon: '🛎️', visible: state.hasPermission('frontoffice:checkin') || state.hasPermission('folios:view') }
        ]
      },
      {
        title: 'Rooms & Housekeeping',
        items: [
          { route: 'rooms', label: 'Rooms & Pricing', icon: '🛏️', visible: state.hasPermission('rooms:view') },
          { route: 'housekeeping', label: 'Housekeeping Board', icon: '🧹', visible: state.hasPermission('rooms:status_change') }
        ]
      },
      {
        title: 'Billing & Cashier',
        items: [
          { route: 'folios', label: 'Guest Folios', icon: '💳', visible: state.hasPermission('folios:view') },
          { route: 'invoices', label: 'Invoices & Receipts', icon: '🧾', visible: state.hasPermission('invoices:view') }
        ]
      },
      {
        title: 'Accounting',
        items: [
          { route: 'accounting', label: 'Revenue & Expenses', icon: '📈', visible: state.hasPermission('accounting:view') },
          { route: 'reconciliation', label: 'Daily Reconciliation', icon: '⚖️', visible: state.hasPermission('accounting:reconciliation') }
        ]
      },
      {
        title: 'Reports & Audits',
        items: [
          { route: 'reports', label: 'Operational Reports', icon: '📋', visible: state.hasPermission('reports:view') },
          { route: 'audit', label: 'Audit Trail', icon: '🔒', visible: state.hasPermission('audit:view') }
        ]
      },
      {
        title: 'System Administration',
        items: [
          { route: 'users', label: 'User Accounts', icon: '👤', visible: state.hasPermission('users:manage') },
          { route: 'settings', label: 'Hotel Settings', icon: '⚙️', visible: state.hasPermission('settings:manage') }
        ]
      }
    ];

    let html = '';
    sections.forEach(sec => {
      const visibleItems = sec.items.filter(item => item.visible);
      if (visibleItems.length === 0) return;

      html += `<div class="nav-section-title">${sec.title}</div>`;
      visibleItems.forEach(item => {
        const isActive = state.currentRoute === item.route ? 'active' : '';
        html += `
          <a class="nav-item ${isActive}" data-route="${item.route}">
            <span class="icon">${item.icon}</span>
            <span>${item.label}</span>
          </a>
        `;
      });
    });

    nav.innerHTML = html;

    // Attach click events
    nav.querySelectorAll('.nav-item').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const route = link.dataset.route;
        router.navigate(route);
      });
    });
  }
};
