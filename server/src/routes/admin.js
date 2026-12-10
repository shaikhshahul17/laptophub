const router = require('express').Router(); const pool = require('../db');
const { wrap, auth, role } = require('../middleware'); const { log } = require('./activity');
router.use(auth, role('admin')); // everything here is owner-only
const q = async (sql, p) => (await pool.query(sql, p)).rows;
const safe = async (sql, p, fallback) => { try { return await q(sql, p); } catch (e) { console.error(e.message); return fallback; } }; // a missing activity table must not break the whole dashboard
const idOf = (req) => (/^\d+$/.test(req.params.id) ? Number(req.params.id) : 0);
const LIVE = "o.status<>'cancelled'";
const MONTHS = "generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') m"; // the last 6 months

// ---- Overview and Manage pages ----
router.get('/stats', wrap(async (req, res) => {
  const [t] = await q(`SELECT COUNT(*)::int orders, COALESCE(SUM(total),0) revenue, COALESCE(SUM(discount),0) discounts FROM orders o WHERE ${LIVE}`);
  const [s] = await q(`SELECT COALESCE(SUM(oi.qty),0)::int sold FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE ${LIVE}`);
  const [c] = await q("SELECT COUNT(*)::int customers FROM users WHERE role='customer'");
  const [v] = await q("SELECT COUNT(*)::int vendor_count FROM users WHERE role IN ('vendor','admin')");
  const monthly = await q(`SELECT to_char(m,'Mon') AS label, COALESCE(SUM(o.total),0)::float AS value FROM ${MONTHS}
    LEFT JOIN orders o ON date_trunc('month', o.created_at)=m AND o.status<>'cancelled' GROUP BY m ORDER BY m`);
  const daily = await q(`SELECT to_char(d,'DD Mon') AS label, COALESCE(SUM(o.total),0)::float AS value FROM generate_series(current_date - 13, current_date, interval '1 day') d
    LEFT JOIN orders o ON o.created_at::date=d::date AND o.status<>'cancelled' GROUP BY d ORDER BY d`);
  const best = await q(`SELECT p.id, p.name, SUM(oi.qty)::int AS sold, SUM(oi.qty*oi.price) AS revenue FROM order_items oi
    JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id WHERE ${LIVE} GROUP BY p.id ORDER BY sold DESC, revenue DESC LIMIT 5`);
  const [act] = await safe("SELECT COUNT(DISTINCT user_id)::int AS n FROM activity WHERE user_id IS NOT NULL AND created_at > now() - interval '24 hours'", [], [{ n: 0 }]);
  const latest = await safe('SELECT a.id,a.type,a.text,a.created_at,u.name FROM activity a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 6', [], []);
  const recent = await q('SELECT o.id,o.total,o.status,o.free_gift,o.created_at,u.name customer FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC LIMIT 10');
  const pending = await q('SELECT p.id,p.name,p.price,p.created_at,u.name vendor FROM products p JOIN users u ON u.id=p.vendor_id WHERE NOT p.approved ORDER BY p.created_at');
  const listings = await q('SELECT p.id,p.name,p.price,p.stock,p.approved,p.active,p.created_at,u.name vendor FROM products p JOIN users u ON u.id=p.vendor_id ORDER BY p.created_at DESC LIMIT 100');
  const coupons = await q('SELECT * FROM coupons ORDER BY id DESC');
  res.json({ ...t, ...s, ...c, ...v, activeToday: act.n, monthly, daily, best, latest, recent, pending, listings, coupons });
}));

// ---- Customers ----
router.get('/customers', wrap(async (req, res) => {
  const like = `%${String(req.query.q || '').trim().slice(0, 60)}%`;
  res.json(await q(`SELECT u.id,u.name,u.email,u.phone,u.created_at,u.last_login_at,
      COUNT(o.id) FILTER (WHERE o.status<>'cancelled')::int AS orders,
      COALESCE(SUM(o.total) FILTER (WHERE o.status<>'cancelled'),0) AS spent,
      MAX(o.created_at) FILTER (WHERE o.status<>'cancelled') AS last_order,
      (SELECT MAX(a.created_at) FROM activity a WHERE a.user_id=u.id) AS last_active
    FROM users u LEFT JOIN orders o ON o.user_id=u.id
    WHERE u.role='customer' AND (u.name ILIKE $1 OR u.email ILIKE $1)
    GROUP BY u.id ORDER BY COALESCE(MAX(o.created_at), u.created_at) DESC LIMIT 200`, [like]));
}));
router.get('/customers/:id', wrap(async (req, res) => {
  const id = idOf(req);
  const [user] = await q("SELECT id,name,email,phone,created_at,last_login_at FROM users WHERE id=$1 AND role='customer'", [id]);
  if (!user) return res.status(404).json({ error: 'Customer not found' });
  const [a] = await q('SELECT COUNT(*)::int AS n FROM addresses WHERE user_id=$1', [id]);
  const orders = await q(`SELECT o.id,o.total,o.status,o.created_at,o.coupon_code,o.free_gift,o.shipping_address,
      COALESCE(json_agg(json_build_object('product_id',oi.product_id,'name',p.name,'qty',oi.qty,'price',oi.price) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL),'[]') AS items
    FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id LEFT JOIN products p ON p.id=oi.product_id
    WHERE o.user_id=$1 GROUP BY o.id ORDER BY o.id DESC`, [id]);
  const activity = await q('SELECT id,type,text,created_at FROM activity WHERE user_id=$1 ORDER BY id DESC LIMIT 30', [id]);
  res.json({ user, addresses: a.n, orders, activity });
}));

// ---- Vendors (dealers, and you as the owner) ----
router.get('/vendors', wrap(async (req, res) => {
  res.json(await q(`SELECT u.id,u.name,u.email,u.role,u.created_at,
      (SELECT COUNT(*)::int FROM products p WHERE p.vendor_id=u.id AND p.approved AND p.active) AS live,
      (SELECT COUNT(*)::int FROM products p WHERE p.vendor_id=u.id AND NOT p.approved) AS pending,
      (SELECT COALESCE(SUM(oi.qty),0)::int FROM order_items oi JOIN products p ON p.id=oi.product_id JOIN orders o ON o.id=oi.order_id WHERE p.vendor_id=u.id AND ${LIVE}) AS sold,
      (SELECT COALESCE(SUM(oi.qty*oi.price),0) FROM order_items oi JOIN products p ON p.id=oi.product_id JOIN orders o ON o.id=oi.order_id WHERE p.vendor_id=u.id AND ${LIVE}) AS revenue,
      (SELECT MAX(a.created_at) FROM activity a WHERE a.user_id=u.id) AS last_active
    FROM users u WHERE u.role IN ('vendor','admin') ORDER BY revenue DESC, u.id`, []));
}));
router.get('/vendors/:id', wrap(async (req, res) => {
  const id = idOf(req);
  const [user] = await q("SELECT id,name,email,phone,role,created_at,last_login_at FROM users WHERE id=$1 AND role IN ('vendor','admin')", [id]);
  if (!user) return res.status(404).json({ error: 'Vendor not found' });
  const laptops = await q(`SELECT p.id,p.name,p.price,p.stock,p.approved,p.active,p.created_at,
      COALESCE(SUM(oi.qty) FILTER (WHERE o.status<>'cancelled'),0)::int AS sold
    FROM products p LEFT JOIN order_items oi ON oi.product_id=p.id LEFT JOIN orders o ON o.id=oi.order_id
    WHERE p.vendor_id=$1 GROUP BY p.id ORDER BY p.id DESC`, [id]);
  const monthly = await q(`SELECT to_char(m,'Mon') AS label, COALESCE(SUM(x.amount),0)::float AS value FROM ${MONTHS}
    LEFT JOIN (SELECT o.created_at, oi.qty*oi.price AS amount FROM order_items oi JOIN products p ON p.id=oi.product_id AND p.vendor_id=$1
               JOIN orders o ON o.id=oi.order_id AND o.status<>'cancelled') x ON date_trunc('month', x.created_at)=m GROUP BY m ORDER BY m`, [id]);
  const activity = await q('SELECT id,type,text,created_at FROM activity WHERE user_id=$1 ORDER BY id DESC LIMIT 30', [id]);
  res.json({ user, laptops, monthly, activity });
}));

// ---- Activity feed ----
const GROUPS = { orders: ['order', 'cancel'], logins: ['login', 'register'], listings: ['listing'], reviews: ['review', 'like'], searches: ['search', 'view'] };
router.get('/activity', wrap(async (req, res) => {
  const types = GROUPS[req.query.type] || null;
  const before = /^\d+$/.test(String(req.query.before)) ? Number(req.query.before) : null;
  const rows = await q(`SELECT a.id,a.type,a.text,a.created_at,a.user_id,u.name FROM activity a LEFT JOIN users u ON u.id=a.user_id
    WHERE ($1::text[] IS NULL OR a.type = ANY($1)) AND ($2::int IS NULL OR a.id < $2) ORDER BY a.id DESC LIMIT 51`, [types, before]);
  res.json({ items: rows.slice(0, 50), more: rows.length > 50 });
}));

// ---- Actions ----
router.put('/products/:id/approve', wrap(async (req, res) => {
  const { rows: [p] } = await pool.query('UPDATE products SET approved=true WHERE id=$1 RETURNING id,name', [idOf(req)]);
  if (p) log(req.user.id, 'listing', `approved laptop ${p.name}`, p.id);
  res.json({ ok: true });
}));
router.put('/orders/:id/status', wrap(async (req, res) => {
  if (!['pending', 'paid', 'shipped', 'delivered', 'cancelled'].includes(req.body.status)) return res.status(400).json({ error: 'Bad status' });
  await pool.query('UPDATE orders SET status=$1 WHERE id=$2', [req.body.status, idOf(req)]);
  log(req.user.id, 'order', `changed order #${idOf(req)} to ${req.body.status}`);
  res.json({ ok: true });
}));
router.post('/coupons', wrap(async (req, res) => {
  const { code, percent_off, min_amount } = req.body;
  if (!code || !(percent_off >= 1 && percent_off <= 90)) return res.status(400).json({ error: 'Code and a 1-90% discount are required' });
  const [c] = await q('INSERT INTO coupons(code,percent_off,min_amount) VALUES(upper($1),$2,$3) RETURNING *', [code, percent_off, min_amount || 0]);
  res.json(c);
}));
module.exports = router;