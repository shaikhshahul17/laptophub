const router = require('express').Router(); const jwt = require('jsonwebtoken'); const rateLimit = require('express-rate-limit');
const pool = require('../db'); const { wrap } = require('../middleware');

// Records one thing that happened on the site. A logging problem must never break the real request, so errors are only printed.
const log = (userId, type, text, productId = null) =>
  pool.query('INSERT INTO activity(user_id,type,text,product_id) VALUES($1,$2,$3,$4)', [userId || null, type, String(text).slice(0, 200), productId])
    .catch((e) => console.error('activity log failed:', e.message));

// Visitors (logged in or not) tell us which laptop they opened and what they searched for. No IP address is stored.
router.post('/', rateLimit({ windowMs: 60 * 1000, max: 60 }), wrap(async (req, res) => {
  let userId = null;
  try { userId = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET).id; } catch { /* not logged in */ }
  if (req.body.type === 'view') {
    const { rows: [p] } = await pool.query('SELECT id,name FROM products WHERE id=$1 AND approved AND active', [/^\d+$/.test(String(req.body.productId)) ? req.body.productId : 0]);
    if (p) log(userId, 'view', `viewed ${p.name}`, p.id);
  } else if (req.body.type === 'search') {
    const term = String(req.body.term || '').trim().slice(0, 60);
    if (term.length >= 2) log(userId, 'search', `searched for "${term}"`);
  }
  res.json({ ok: true });
}));
router.log = log; // the other route files use it: const { log } = require('./activity');
module.exports = router;