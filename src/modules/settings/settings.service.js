const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const config = require('../../config');
const { AppError } = require('../../middleware/errorHandler');

class SettingsService {
  getAllSettings() {
    const list = db.find('system_settings');
    const settingsMap = {};
    list.forEach(s => {
      settingsMap[s.setting_key] = s.setting_value;
    });

    return {
      hotel_name: settingsMap.hotel_name || config.hotel.name,
      hotel_currency: settingsMap.hotel_currency || config.hotel.currency,
      hotel_currency_symbol: settingsMap.hotel_currency_symbol || config.hotel.currencySymbol,
      hotel_tax_rate: settingsMap.hotel_tax_rate || String(config.hotel.taxRate),
      hotel_address: settingsMap.hotel_address || config.hotel.address,
      hotel_phone: settingsMap.hotel_phone || config.hotel.phone,
      hotel_email: settingsMap.hotel_email || config.hotel.email,
      hotel_website: settingsMap.hotel_website || config.hotel.website,
      hotel_tax_id: settingsMap.hotel_tax_id || config.hotel.taxId,
      check_in_time: settingsMap.check_in_time || '14:00',
      check_out_time: settingsMap.check_out_time || '11:00'
    };
  }

  updateSettings(updates, currentUser, { ipAddress, userAgent } = {}) {
    return db.transaction(() => {
      const allowedKeys = [
        'hotel_name',
        'hotel_currency',
        'hotel_currency_symbol',
        'hotel_tax_rate',
        'hotel_address',
        'hotel_phone',
        'hotel_email',
        'hotel_website',
        'hotel_tax_id',
        'check_in_time',
        'check_out_time'
      ];

      for (const [key, val] of Object.entries(updates)) {
        if (!allowedKeys.includes(key)) continue;

        const existing = db.findOne('system_settings', s => s.setting_key === key);
        if (existing) {
          db.update('system_settings', existing.id, {
            setting_value: String(val)
          });
        } else {
          db.insert('system_settings', {
            setting_key: key,
            setting_value: String(val),
            category: 'general'
          });
        }
      }

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'SETTINGS_UPDATED',
        entity: 'system_settings',
        newValue: updates,
        ipAddress,
        userAgent
      });

      return this.getAllSettings();
    });
  }
}

module.exports = new SettingsService();
