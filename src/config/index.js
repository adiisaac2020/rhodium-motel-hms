const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwt: {
    secret: process.env.JWT_SECRET || 'hotel_mgmt_secret_key_development_only_2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },
  hotel: {
    name: process.env.HOTEL_NAME || 'Rhodium Motel Kasangati',
    currency: process.env.HOTEL_CURRENCY || 'UGX',
    currencySymbol: process.env.HOTEL_CURRENCY_SYMBOL || 'UGX',
    taxRate: parseFloat(process.env.HOTEL_TAX_RATE || '18.0'),
    timezone: process.env.HOTEL_TIMEZONE || 'Africa/Kampala',
    address: process.env.HOTEL_ADDRESS || 'Gayaza Road, Kasangati, Wakiso / Kampala, Uganda',
    phone: process.env.HOTEL_PHONE || '+256 700 890 123',
    email: process.env.HOTEL_EMAIL || 'operations@rhodiummotel.com',
    website: process.env.HOTEL_WEBSITE || 'https://rhodiummotel.com',
    taxId: process.env.HOTEL_TAX_ID || 'TIN-1008492011'
  },
  dataDir: path.resolve(__dirname, '../../', process.env.DATA_DIR || './data')
};
