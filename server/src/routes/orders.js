const router = require('express').Router(); const pool = require('../db');
const { wrap, auth, bad } = require('../middleware'); const { log } = require('./activity');

router.post('/', auth, wrap(async (req, res) => {
  const { items, coupon, addressId } = req.body;
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your cart is empty' });
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // The order keeps a copy of the delivery address, so later edits to the address book never change old orders
    const { rows: [ad] } = await db.query('SELECT * FROM addresses WHERE id=$1 AND user_id=$2', [/^\d+$/.test(String(addressId)) ? addressId : 0, req.user.id]);
    if (!ad) throw bad('Choose a delivery address');
    const ship = `${ad.full_name}, ${ad.phone}\n${ad.line1}${ad.line2 ? ', ' + ad.line2 : ''}\n${ad.city}, ${ad.state} ${ad.pincode}`;
    let subtotal = 0; const lines = [];
    for (const it of items) {
      const qty = parseInt(it.qty, 10); if (!(qty > 0)) throw bad('Invalid quantity');
      // Price always comes from the database, never from the browser
      const { rows: [p] } = await db.query(
        'SELECT id,name,price,stock FROM products WHERE id=$1 AND approved AND active FOR UPDATE', [it.productId]);
      if (!p || p.stock < qty) throw bad(`Not enough stock for ${p ? p.name : 'an item'}`);
      subtotal += Number(p.price) * qty; lines.push({ p, qty });
    }
    let discount = 0, code = null;
    if (coupon) {
      const { rows: [c] } = await db.query(
        'SELECT * FROM coupons WHERE code=upper($1) AND active AND (expires_at IS NULL OR expires_at>now())', [coupon]);
      if (!c) throw bad('Coupon is invalid or expired');
      if (subtotal < Number(c.min_amount)) throw bad(`Coupon needs a purchase of at least ${c.min_amount}`);
      discount = Math.round(subtotal * c.percent_off) / 100; code = c.code;
    }
    const gift = subtotal >= Number(process.env.FREE_GIFT_MIN || 50000) ? 'Free mouse or bag' : null;
    const { rows: [o] } = await db.query(
      'INSERT INTO orders(user_id,subtotal,discount,total,coupon_code,free_gift,shipping_address) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',
      [req.user.id, subtotal, discount, subtotal - discount, code, gift, ship]);
    for (const { p, qty } of lines) {
      await db.query('INSERT INTO order_items(order_id,product_id,qty,price) VALUES($1,$2,$3,$4)', [o.id, p.id, qty, p.price]);
      await db.query('UPDATE products SET stock=stock-$1 WHERE id=$2', [qty, p.id]);
    }
    await db.query('COMMIT');
    log(req.user.id, 'order', `placed order #${o.id} for ₹${Number(o.total).toLocaleString('en-IN')}`);
    res.json(o);
  } catch (e) {
    await db.query('ROLLBACK');
    if (e.bad) return res.status(400).json({ error: e.message });
    throw e;
  } finally { db.release(); }
}));

router.get('/mine', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM orders WHERE user_id=$1 ORDER BY id DESC', [req.user.id]);
  res.json(rows);
}));
module.exports = router;