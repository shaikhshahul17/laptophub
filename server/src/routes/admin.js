const router = require('express').Router(); const pool = require('../db');
const { wrap, auth, role } = require('../middleware');
router.use(auth, role('admin')); // everything here is owner-only
const q = async (sql, p) => (await pool.query(sql, p)).rows;
const LIVE = "o.status<>'cancelled'";

router.get('/stats', wrap(async (req, res) => {
  const [t] = await q(`SELECT COUNT(*)::int orders, COALESCE(SUM(total),0) revenue, COALESCE(SUM(discount),0) discounts FROM orders o WHERE ${LIVE}`);
  const [s] = await q(`SELECT COALESCE(SUM(oi.qty),0)::int sold FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE ${LIVE}`);
  const [c] = await q("SELECT COUNT(*)::int customers FROM users WHERE role='customer'");
  const vendors = await q(`SELECT u.name, SUM(oi.qty)::int sold, SUM(oi.qty*oi.price) revenue FROM order_items oi
    JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id JOIN users u ON u.id=p.vendor_id
    WHERE ${LIVE} GROUP BY u.name ORDER BY revenue DESC`);
  const recent = await q('SELECT o.id,o.total,o.status,o.free_gift,o.created_at,u.name customer FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC LIMIT 10');
  const pending = await q('SELECT p.id,p.name,p.price,u.name vendor FROM products p JOIN users u ON u.id=p.vendor_id WHERE NOT p.approved');
  const coupons = await q('SELECT * FROM coupons ORDER BY id DESC');
  res.json({ ...t, ...s, ...c, vendors, recent, pending, coupons });
}));

router.put('/products/:id/approve', wrap(async (req, res) => {
  await pool.query('UPDATE products SET approved=true WHERE id=$1', [req.params.id]); res.json({ ok: true });
}));
router.put('/orders/:id/status', wrap(async (req, res) => {
  if (!['pending', 'paid', 'shipped', 'delivered', 'cancelled'].includes(req.body.status)) return res.status(400).json({ error: 'Bad status' });
  await pool.query('UPDATE orders SET status=$1 WHERE id=$2', [req.body.status, req.params.id]); res.json({ ok: true });
}));
router.post('/coupons', wrap(async (req, res) => {
  const { code, percent_off, min_amount } = req.body;
  if (!code || !(percent_off >= 1 && percent_off <= 90)) return res.status(400).json({ error: 'Code and a 1-90% discount are required' });
  const [c] = await q('INSERT INTO coupons(code,percent_off,min_amount) VALUES(upper($1),$2,$3) RETURNING *', [code, percent_off, min_amount || 0]);
  res.json(c);
}));
module.exports = router;
