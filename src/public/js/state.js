/**
 * Application State Store & Authentication Orchestrator
 */

const state = {
  currentUser: null,
  permissions: [],
  currentRole: 'receptionist',
  hotelSettings: {
    hotel_name: 'Rhodium Motel Kasangati',
    hotel_currency: 'UGX',
    hotel_currency_symbol: 'UGX',
    hotel_tax_rate: '18.0'
  },
  currentRoute: 'dashboard',

  // Pre-configured staff credentials for 1-click testing
  demoAccounts: {
    receptionist: { email: 'receptionist@hotel.com', password: 'Reception@123' },
    manager: { email: 'manager@hotel.com', password: 'Manager@123' },
    accountant: { email: 'accountant@hotel.com', password: 'Accountant@123' },
    admin: { email: 'admin@hotel.com', password: 'Admin@123' }
  },

  async init() {
    try {
      // Start real-time hotel clock
      this.initClock();

      // Load hotel settings
      await this.loadSettings();

      // Check if a saved token exists
      const token = api.getToken();
      if (token) {
        try {
          const res = await api.get('/auth/me');
          this.currentUser = res.data.user;
          this.permissions = res.data.permissions;
          this.currentRole = this.currentUser.role;
          this.showAppView();
        } catch {
          // Token expired or invalid
          this.showAuthView();
        }
      } else {
        // Not authenticated: Show dedicated login screen
        this.showAuthView();
      }
    } catch (err) {
      console.error('State initialization error:', err);
      this.showAuthView();
    }
  },

  showAuthView() {
    api.setToken(null);
    this.currentUser = null;
    this.permissions = [];

    const authView = document.getElementById('auth-view');
    const appView = document.getElementById('app');

    if (authView) authView.style.display = 'flex';
    if (appView) appView.style.display = 'none';
  },

  showAppView() {
    const authView = document.getElementById('auth-view');
    const appView = document.getElementById('app');

    if (authView) authView.style.display = 'none';
    if (appView) appView.style.display = 'flex';

    this.updateUserUI();
    navbarComponent.render();
    router.navigate(this.currentRoute || 'dashboard');
  },

  async login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    api.setToken(res.data.token);
    this.currentUser = res.data.user;
    this.permissions = res.data.permissions;
    this.currentRole = this.currentUser.role;

    this.showAppView();
    showToast(`Welcome back, ${this.currentUser.name} (${this.currentUser.role.toUpperCase()})`, 'success');
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore if offline
    }
    this.showAuthView();
    showToast('Signed out of staff session', 'info');
  },

  async switchRole(roleName) {
    const creds = this.demoAccounts[roleName];
    if (!creds) return;

    try {
      await this.login(creds.email, creds.password);
    } catch (err) {
      showToast(`Role switch failed: ${err.message}`, 'error');
    }
  },

  async loadSettings() {
    try {
      const res = await api.get('/settings');
      if (res.data) {
        this.hotelSettings = res.data;
        const brandEls = [
          document.getElementById('brand-hotel-name'),
          document.getElementById('auth-hotel-name')
        ];
        brandEls.forEach(el => {
          if (el) el.textContent = this.hotelSettings.hotel_name;
        });
      }
    } catch (e) {
      console.warn('Could not load settings yet:', e);
    }
  },

  updateUserUI() {
    if (!this.currentUser) return;

    const nameEl = document.getElementById('user-display-name');
    const roleEl = document.getElementById('user-display-role');
    const avatarEl = document.getElementById('user-avatar-initials');

    if (nameEl) nameEl.textContent = this.currentUser.name;
    if (roleEl) roleEl.textContent = this.currentUser.role.toUpperCase();
    if (avatarEl) {
      const initials = this.currentUser.name
        .split(' ')
        .map(n => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      avatarEl.textContent = initials;
    }

    // Update Topbar Dropdown Pill
    const pillIcon = document.getElementById('current-role-pill-icon');
    const pillName = document.getElementById('current-role-pill-name');

    const roleIcons = {
      admin: '👑',
      manager: '👔',
      accountant: '💼',
      receptionist: '🛎️'
    };

    const roleTitles = {
      admin: 'Administrator',
      manager: 'Manager',
      accountant: 'Accountant',
      receptionist: 'Receptionist'
    };

    if (pillIcon) pillIcon.textContent = roleIcons[this.currentUser.role] || '👤';
    if (pillName) pillName.textContent = roleTitles[this.currentUser.role] || this.currentUser.role;
  },

  initClock() {
    const clockEl = document.getElementById('live-clock');
    if (!clockEl) return;

    function update() {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      clockEl.textContent = `${timeStr} • Kampala, Uganda (EAT)`;
    }

    update();
    setInterval(update, 1000);
  },

  hasPermission(permission) {
    if (!this.currentUser) return false;
    if (this.currentUser.role === 'admin') return true;
    return this.permissions.includes(permission);
  },

  formatMoney(amount) {
    const num = parseFloat(amount) || 0;
    const symbol = this.hotelSettings.hotel_currency_symbol || 'UGX';
    return `${symbol} ${Math.round(num).toLocaleString()}`;
  }
};
