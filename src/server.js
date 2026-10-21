const app = require('./app');
const config = require('./config');
const { seed } = require('./database/seeder');

// Automatically seed database on first launch if empty
try {
  seed(false);
} catch (err) {
  console.error('[Startup] Failed to run database seed check:', err);
}

const server = app.listen(config.port, () => {
  console.log('================================================================');
  console.log(`🏨  ${config.hotel.name} - Operations Platform`);
  console.log(`🚀  Server running on http://localhost:${config.port}`);
  console.log(`⚙️   Environment: ${config.nodeEnv}`);
  console.log(`💰  Base Currency: ${config.hotel.currency}`);
  console.log('================================================================');
  console.log('Default Seed Accounts:');
  console.log('  👑 Administrator : admin@hotel.com       / Admin@123');
  console.log('  👔 Manager       : manager@hotel.com     / Manager@123');
  console.log('  💼 Accountant    : accountant@hotel.com  / Accountant@123');
  console.log('  🛎️ Receptionist  : receptionist@hotel.com/ Reception@123');
  console.log('================================================================');
});

// Graceful termination handling
process.on('SIGINT', () => {
  console.log('\n[Shutdown] Closing HTTP server gracefully...');
  server.close(() => {
    console.log('[Shutdown] Server closed. Safe exit.');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n[Shutdown] SIGTERM received. Closing HTTP server...');
  server.close(() => {
    process.exit(0);
  });
});
