const router = require('express').Router(); const pool = require('../db');
const { wrap, auth, bad } = require('../middleware'); const { log } = require('./activity');
router.use(auth); // everything here is for the logged-in person only
const q = async (sql, p) => (await pool.query(sql, p)).rows;
const idOf = (req) => (/^\d+$/.test(req.params.id) ? Number(req.params.id) : 0);

// ---- Profile ----
router.get('/me', wrap(async (req, res) => {
  const [u] = await q('SELECT id,name,email,phone,role,created_at FROM users WHERE id=$1', [req.user.id]);
  res.json(u);
}));
router.put('/me', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim(), phone = String(req.body.phone || '').replace(/\s/g, '');
  if (!name || name.length > 60) return res.status(400).json({ error: 'Enter your name (up to 60 characters)' });
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
  const [u] = await q('UPDATE users SET name=$1, phone=$2 WHERE id=$3 RETURNING id,name,email,phone,role', [name, phone || null, req.user.id]);
  res.json(u);
}));

// ---- Addresses ----
function readAddress(b) {
  const a = {}; for (const k of ['label', 'full_name', 'phone', 'line1', 'line2', 'city', 'state', 'pincode']) a[k] = String(b[k] || '').trim();
  a.phone = a.phone.replace(/\s/g, ''); a.label = a.label.slice(0, 20);
  const err =
    !a.full_name || a.full_name.length > 60 ? 'Enter the full name' :
    !/^[6-9]\d{9}$/.test(a.phone) ? 'Enter a valid 10-digit mobile number' :
    a.line1.length < 3 || a.line1.length > 120 ? 'Enter the house number and street' :
    a.line2.length > 120 ? 'Address line 2 is too long' :
    !a.city || a.city.length > 60 ? 'Enter the city' :
    !a.state || a.state.length > 60 ? 'Enter the state' :
    !/^\d{6}$/.test(a.pincode) ? 'Enter a valid 6-digit pincode' : null;
  return { a, err };
}
router.get('/addresses', wrap(async (req, res) => {
  res.json(await q('SELECT * FROM addresses WHERE user_id=$1 ORDER BY is_default DESC, id DESC', [req.user.id]));
}));
router.post('/addresses', wrap(async (req, res) => {
  const { a, err } = readAddress(req.body); if (err) return res.status(400).json({ error: err });
  const [{ n }] = await q('SELECT COUNT(*)::int AS n FROM addresses WHERE user_id=$1', [req.user.id]);
  if (n >= 10) return res.status(400).json({ error: 'You can save up to 10 addresses' });
  const isDefault = n === 0 || req.body.is_default === true; // the first address is the default
  if (isDefault) await pool.query('UPDATE addresses SET is_default=false WHERE user_id=$1', [req.user.id]);
  const [row] = await q(`INSERT INTO addresses(user_id,label,full_name,phone,line1,line2,city,state,pincode,is_default)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [req.user.id, a.label, a.full_name, a.phone, a.line1, a.line2, a.city, a.state, a.pincode, isDefault]);
  res.json(row);
}));
router.put('/addresses/:id', wrap(async (req, res) => {
  const { a, err } = readAddress(req.body); if (err) return res.status(400).json({ error: err });
  const r = await pool.query(`UPDATE addresses SET label=$1,full_name=$2,phone=$3,line1=$4,line2=$5,city=$6,state=$7,pincode=$8 WHERE id=$9 AND user_id=$10`,
    [a.label, a.full_name, a.phone, a.line1, a.line2, a.city, a.state, a.pincode, idOf(req), req.user.id]);
  if (!r.rowCount) return res.status(404).json({ error: 'Address not found' });
  res.json({ ok: true });
}));
router.put('/addresses/:id/default', wrap(async (req, res) => {
  const { rows: [x] } = await pool.query('SELECT 1 FROM addresses WHERE id=$1 AND user_id=$2', [idOf(req), req.user.id]);
  if (!x) return res.status(404).json({ error: 'Address not found' });
  await pool.query('UPDATE addresses SET is_default=(id=$1) WHERE user_id=$2', [idOf(req), req.user.id]);
  res.json({ ok: true });
}));
router.delete('/addresses/:id', wrap(async (req, res) => {
  const r = await pool.query('DELETE FROM addresses WHERE id=$1 AND user_id=$2 RETURNING is_default', [idOf(req), req.user.id]);
  if (!r.rowCount) return res.status(404).json({ error: 'Address not found' });
  if (r.rows[0].is_default) // keep one default: promote the newest remaining address
    await pool.query('UPDATE addresses SET is_default=true WHERE id=(SELECT id FROM addresses WHERE user_id=$1 ORDER BY id DESC LIMIT 1)', [req.user.id]);
  res.json({ ok: true });
}));

// ---- Orders ----
router.get('/orders', wrap(async (req, res) => {
  res.json(await q(`SELECT o.id,o.subtotal,o.discount,o.total,o.coupon_code,o.free_gift,o.status,o.shipping_address,o.created_at,
    COALESCE(json_agg(json_build_object('product_id',oi.product_id,'name',p.name,'qty',oi.qty,'price',oi.price,'image_url',p.image_url) ORDER BY oi.id)
      FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
    FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id LEFT JOIN products p ON p.id=oi.product_id
    WHERE o.user_id=$1 GROUP BY o.id ORDER BY o.id DESC`, [req.user.id]));
}));
// A customer can cancel only while the order is still pending; the stock goes back on the shelf
router.put('/orders/:id/cancel', wrap(async (req, res) => {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: [o] } = await db.query("UPDATE orders SET status='cancelled' WHERE id=$1 AND user_id=$2 AND status='pending' RETURNING id", [idOf(req), req.user.id]);
    if (!o) throw bad('Only orders that are still pending can be cancelled');
    await db.query('UPDATE products p SET stock = p.stock + oi.qty FROM order_items oi WHERE oi.order_id=$1 AND oi.product_id=p.id', [o.id]);
    await db.query('COMMIT'); log(req.user.id, 'cancel', `cancelled order #${o.id}`); res.json({ ok: true });
  } catch (e) {
    await db.query('ROLLBACK');
    if (e.bad) return res.status(400).json({ error: e.message });
    throw e;
  } finally { db.release(); }
}));
module.exports = router;