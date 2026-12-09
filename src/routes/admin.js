const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-in-production';

// ── Seed default admin ────────────────────────────────────────────────────
const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10);
const created = db.ensureDefaultAdmin('admin', hash);
if (created) console.log('Default admin: admin / admin123 — set ADMIN_PASSWORD env var to change');

// ── Auth middleware ────────────────────────────────────────────────────────
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try { req.admin = jwt.verify(header.slice(7), JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}

// ── Login ──────────────────────────────────────────────────────────────────
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.getAdmin(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '12h' });
  res.json({ token });
});

// ── List quotes ────────────────────────────────────────────────────────────
router.get('/quotes', auth, (req, res) => {
  const { status, search, page = 1, limit = 50 } = req.query;
  const result = db.getQuotes({ status, search, page: Number(page), limit: Number(limit) });
  res.json({ ...result, page: Number(page) });
});

// ── Single quote ───────────────────────────────────────────────────────────
router.get('/quotes/:id', auth, (req, res) => {
  const quote = db.getQuote(req.params.id);
  if (!quote) return res.status(404).json({ error: 'Not found' });
  res.json(quote);
});

// ── Update quote ───────────────────────────────────────────────────────────
router.patch('/quotes/:id', auth, (req, res) => {
  const { status, adminNotes, assignedTo, followUpDate } = req.body;
  const quote = db.getQuote(req.params.id);
  if (!quote) return res.status(404).json({ error: 'Not found' });

  const patch = {};
  if (adminNotes !== undefined) patch.admin_notes = adminNotes;
  if (assignedTo !== undefined) patch.assigned_to = assignedTo;
  if (followUpDate !== undefined) patch.follow_up_date = followUpDate;

  if (status && status !== quote.status) {
    patch.status = status;
    const history = quote.history || [];
    history.push({
      old_status: quote.status,
      new_status: status,
      note: adminNotes || null,
      changed_at: new Date().toISOString()
    });
    patch.history = history;
  }

  db.updateQuote(req.params.id, patch);
  res.json({ success: true });
});

// ── Stats ──────────────────────────────────────────────────────────────────
router.get('/stats', auth, (req, res) => {
  res.json(db.getStats());
});

// ── CSV export ─────────────────────────────────────────────────────────────
router.get('/export', auth, (req, res) => {
  const rows = db.exportCSV();
  const headers = [
    'id','created_at','name','email','phone','company',
    'part_l','part_w','part_h','cavities','sliders','steel_grade',
    'complexity','surface_finish','part_material','annual_quantity','country',
    'price_min','price_max','status','admin_notes','assigned_to','follow_up_date'
  ];
  const csv = [
    headers.join(','),
    ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(','))
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="mold-quotes.csv"');
  res.send(csv);
});

module.exports = router;
