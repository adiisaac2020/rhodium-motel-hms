const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

class TransactionalDatabase {
  constructor(dataDir = config.dataDir) {
    this.dataDir = dataDir;
    this.dbPath = path.join(this.dataDir, 'database.json');
    this.inTransaction = false;
    this.transactionSnapshot = null;
    this.data = this._initialSchema();
    this._ensureDir();
    this.load();
  }

  _ensureDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  _initialSchema() {
    return {
      users: [],
      roles: [],
      rooms: [],
      room_rate_history: [],
      room_status_history: [],
      guests: [],
      reservations: [],
      stays: [],
      folios: [],
      folio_items: [],
      payments: [],
      refunds: [],
      invoices: [],
      expenses: [],
      daily_reconciliations: [],
      audit_logs: [],
      system_settings: [],
      notifications: []
    };
  }

  load() {
    if (fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        // Merge with initial schema to ensure all collections exist
        this.data = { ...this._initialSchema(), ...parsed };
      } catch (err) {
        console.error('Error reading database file, initializing fresh:', err.message);
        this.data = this._initialSchema();
        this.persist();
      }
    } else {
      this.data = this._initialSchema();
      this.persist();
    }
  }

  persist() {
    if (this.inTransaction) {
      // Defer write until commit
      return;
    }
    const tempPath = `${this.dbPath}.tmp.${Date.now()}`;
    const payload = JSON.stringify(this.data, null, 2);
    fs.writeFileSync(tempPath, payload, 'utf8');
    fs.renameSync(tempPath, this.dbPath);
  }

  // ACID Transaction Support
  transaction(callback) {
    if (this.inTransaction) {
      // Nested transaction: already in transaction
      return callback();
    }

    // Take snapshot for rollback
    this.transactionSnapshot = JSON.parse(JSON.stringify(this.data));
    this.inTransaction = true;

    try {
      const result = callback();
      this.inTransaction = false;
      this.transactionSnapshot = null;
      this.persist();
      return result;
    } catch (error) {
      // Rollback
      this.data = this.transactionSnapshot;
      this.inTransaction = false;
      this.transactionSnapshot = null;
      throw error;
    }
  }

  generateId() {
    return crypto.randomUUID();
  }

  generateCode(prefix, sequenceNumber, padding = 4) {
    return `${prefix}-${String(sequenceNumber).padStart(padding, '0')}`;
  }

  // Collection Query APIs
  getCollection(table) {
    if (!this.data[table]) {
      this.data[table] = [];
    }
    return this.data[table];
  }

  find(table, predicate = () => true) {
    const col = this.getCollection(table);
    return col.filter(predicate).map(item => ({ ...item }));
  }

  findAll(table) {
    return this.find(table);
  }

  findOne(table, predicate) {
    const col = this.getCollection(table);
    const item = col.find(predicate);
    return item ? { ...item } : null;
  }

  findById(table, id) {
    return this.findOne(table, item => item.id === id);
  }

  insert(table, doc) {
    const col = this.getCollection(table);
    const item = {
      id: doc.id || this.generateId(),
      ...doc,
      created_at: doc.created_at || new Date().toISOString(),
      updated_at: doc.updated_at || new Date().toISOString()
    };
    col.push(item);
    this.persist();
    return { ...item };
  }

  update(table, id, updates) {
    const col = this.getCollection(table);
    const index = col.findIndex(item => item.id === id);
    if (index === -1) {
      throw new Error(`Record with id ${id} not found in ${table}`);
    }

    const updated = {
      ...col[index],
      ...updates,
      id, // Immutable ID
      created_at: col[index].created_at, // Immutable creation timestamp
      updated_at: new Date().toISOString()
    };

    col[index] = updated;
    this.persist();
    return { ...updated };
  }

  delete(table, id) {
    const col = this.getCollection(table);
    const index = col.findIndex(item => item.id === id);
    if (index === -1) {
      return false;
    }
    col.splice(index, 1);
    this.persist();
    return true;
  }

  count(table, predicate = () => true) {
    const col = this.getCollection(table);
    return col.filter(predicate).length;
  }
}

// Singleton database instance
const db = new TransactionalDatabase();

module.exports = db;
