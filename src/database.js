/**
 * File-based JSON store. Lightweight alternative to SQLite for
 * deployments where native modules can't be compiled. For higher
 * volume, swap in better-sqlite3 or Supabase (env DATABASE_URL).
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const QUOTES_FILE = path.join(DATA_DIR, 'quotes.json');
const ADMINS_FILE = path.join(DATA_DIR, 'admins.json');

function readJSON(file, defaultVal) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return defaultVal; }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// ── Quotes ─────────────────────────────────────────────────────────────────
const db = {
  getQuotes({ status, search, page = 1, limit = 50 } = {}) {
    let rows = readJSON(QUOTES_FILE, []);
    if (status) rows = rows.filter(r => r.status === status);
    if (search) {
      const s = search.toLowerCase();
      rows = rows.filter(r =>
        (r.name || '').toLowerCase().includes(s) ||
        (r.email || '').toLowerCase().includes(s) ||
        (r.company || '').toLowerCase().includes(s)
      );
    }
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const total = rows.length;
    rows = rows.slice((page - 1) * limit, page * limit);
    return { total, rows };
  },

  getQuote(id) {
    const rows = readJSON(QUOTES_FILE, []);
    return rows.find(r => r.id === id) || null;
  },

  insertQuote(q) {
    const rows = readJSON(QUOTES_FILE, []);
    rows.push(q);
    writeJSON(QUOTES_FILE, rows);
  },

  updateQuote(id, patch) {
    const rows = readJSON(QUOTES_FILE, []);
    const idx = rows.findIndex(r => r.id === id);
    if (idx === -1) return false;
    rows[idx] = { ...rows[idx], ...patch, updated_at: new Date().toISOString() };
    writeJSON(QUOTES_FILE, rows);
    return true;
  },

  getStats() {
    const rows = readJSON(QUOTES_FILE, []);
    const counts = { new: 0, contacted: 0, quoted: 0, negotiating: 0, won: 0, lost: 0 };
    let pipelineMin = 0, pipelineMax = 0;
    const weekAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
    let recentWeek = 0;
    for (const r of rows) {
      if (counts[r.status] !== undefined) counts[r.status]++;
      if (r.status !== 'lost') { pipelineMin += r.price_min || 0; pipelineMax += r.price_max || 0; }
      if (r.created_at > weekAgo) recentWeek++;
    }
    return { counts, totalValue: { min: pipelineMin, max: pipelineMax }, recentWeek };
  },

  exportCSV() {
    return readJSON(QUOTES_FILE, []);
  },

  // ── Admin users ────────────────────────────────────────────────────────
  getAdmin(username) {
    const admins = readJSON(ADMINS_FILE, []);
    return admins.find(a => a.username === username) || null;
  },

  ensureDefaultAdmin(username, passwordHash) {
    const admins = readJSON(ADMINS_FILE, []);
    if (!admins.length) {
      admins.push({ id: 1, username, password_hash: passwordHash, created_at: new Date().toISOString() });
      writeJSON(ADMINS_FILE, admins);
      return true;
    }
    return false;
  }
};

module.exports = db;
