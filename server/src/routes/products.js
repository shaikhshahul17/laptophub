const router = require('express').Router(); const pool = require('../db');
const { wrap, auth, role } = require('../middleware');
const multer = require('multer'), path = require('path'), crypto = require('crypto'), fs = require('fs');
const jwt = require('jsonwebtoken'); const { log } = require('./activity');
// With CLOUDINARY_URL set, photos go to Cloudinary (needed online, where the server's disk is wiped on every restart); without it they are saved in server/uploads
const cloudinary = process.env.CLOUDINARY_URL ? require('cloudinary').v2 : null;
const IMG_OK = /^(\/api\/uploads\/[\w-]+\.(jpg|png|webp)|https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/[\w\-./]+)$/;
// Logged-in user if a valid token is sent, otherwise null (product pages are public)
const who = (req) => { try { return jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET); } catch { return null; } };
const RATING = `(SELECT ROUND(AVG(rating),1)::float FROM reviews r WHERE r.product_id=p.id) AS rating, (SELECT COUNT(*) FROM reviews r WHERE r.product_id=p.id)::int AS reviews`;

// Photo uploads: JPG, PNG or WebP up to 2 MB, saved in server/uploads with a random name
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: cloudinary ? multer.memoryStorage() : multer.diskStorage({
    destination: path.join(__dirname, '../../uploads'),
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(EXT[file.mimetype] ? null : new Error('Only JPG, PNG or WebP images are allowed'), !!EXT[file.mimetype]),
});
router.post('/upload', auth, role('vendor', 'admin'), (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 2 MB' : err.message });
    if (!req.file) return res.status(400).json({ error: 'Choose an image first' });
    if (!cloudinary) return res.json({ url: '/api/uploads/' + req.file.filename });
    cloudinary.uploader.upload_stream({ folder: 'laptophub', resource_type: 'image' }, (e, r) => {
      if (e || !r) { console.error(e); return res.status(502).json({ error: 'Photo upload failed, please try again' }); }
      res.json({ url: r.secure_url });
    }).end(req.file.buffer);
  });
});

// Public: approved laptops only
router.get('/', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id,p.name,p.brand,p.price,p.stock,p.specs,p.image_url,u.name AS vendor, ${RATING} FROM products p
     JOIN users u ON u.id=p.vendor_id WHERE p.approved AND p.active AND (p.name ILIKE $1 OR p.brand ILIKE $1)
     ORDER BY p.created_at DESC`, [`%${req.query.q || ''}%`]);
  res.json(rows);
}));

// Dealers add laptops; they wait for admin approval. Admin's own listings go live at once.
router.post('/', auth, role('vendor', 'admin'), wrap(async (req, res) => {
  const name = String(req.body.name || '').trim(), brand = String(req.body.brand || '').trim(), specs = String(req.body.specs || '').trim();
  const price = Number(req.body.price), stock = Number(req.body.stock), image_url = String(req.body.image_url || '');
  const error =
    name.length < 1 || name.length > 100 ? 'Enter the laptop name' :
    brand.length < 1 || brand.length > 40 ? 'Enter the brand' :
    !Number.isInteger(price) || price < 1 || price > 99999999 ? 'Enter a valid price' :
    !Number.isInteger(stock) || stock < 1 || stock > 99999 ? 'Stock must be at least 1' :
    specs.length < 10 || specs.length > 300 ? 'Specs must be 10 to 300 characters' :
    !IMG_OK.test(image_url) ? 'Upload a laptop photo' : null; // photos must come from this site's upload
  if (error) return res.status(400).json({ error });
  const { rows: [p] } = await pool.query(
    `INSERT INTO products(vendor_id,name,brand,price,stock,specs,image_url,approved) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.user.id, name, brand, price, stock, specs, image_url, req.user.role === 'admin']);
  log(req.user.id, 'listing', `added laptop ${p.name}${p.approved ? '' : ' (waiting for approval)'}`, p.id);
  res.json(p);
}));

// Dealer's own listings with units sold
router.get('/mine', auth, role('vendor', 'admin'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.*, COALESCE(SUM(oi.qty),0)::int AS sold FROM products p LEFT JOIN order_items oi ON oi.product_id=p.id
     WHERE p.vendor_id=$1 GROUP BY p.id ORDER BY p.id DESC`, [req.user.id]);
  res.json(rows);
}));
// Dealers can change price, stock and visibility of their own laptops
router.put('/:id', auth, role('vendor', 'admin'), wrap(async (req, res) => {
  const { price, stock, active } = req.body;
  if (!Number.isInteger(+price) || +price < 1 || +price > 99999999 || !Number.isInteger(+stock) || +stock < 0 || +stock > 99999)
    return res.status(400).json({ error: 'Enter a valid price and stock' });
  const r = await pool.query('UPDATE products SET price=$1, stock=$2, active=$3 WHERE id=$4 AND vendor_id=$5 RETURNING name',
    [price, stock, active !== false, req.params.id, req.user.id]);
  if (!r.rowCount) return res.status(404).json({ error: 'Laptop not found' });
  log(req.user.id, 'listing', `updated ${r.rows[0].name} (price ${price}, stock ${stock}, ${active === false ? 'hidden' : 'visible'})`, Number(req.params.id));
  res.json({ ok: true });
}));
// One laptop's page data (with rating, likes, and whether this visitor liked it)
router.get('/:id([0-9]+)', wrap(async (req, res) => {
  const me = who(req);
  const { rows: [p] } = await pool.query(
    `SELECT p.id,p.name,p.brand,p.price,p.stock,p.specs,p.image_url,p.created_at,u.name AS vendor, ${RATING},
     (SELECT COUNT(*) FROM likes l WHERE l.product_id=p.id)::int AS likes,
     EXISTS(SELECT 1 FROM likes l WHERE l.product_id=p.id AND l.user_id=$2) AS liked
     FROM products p JOIN users u ON u.id=p.vendor_id WHERE p.id=$1 AND p.approved AND p.active`, [req.params.id, me ? me.id : 0]);
  if (!p) return res.status(404).json({ error: 'Laptop not found' });
  res.json(p);
}));

// Similar laptops: same brand, or a price within 40% of this one
router.get('/:id([0-9]+)/similar', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id,p.name,p.brand,p.price,p.stock,p.specs,p.image_url,u.name AS vendor, ${RATING}
     FROM products p JOIN users u ON u.id=p.vendor_id, (SELECT brand, price FROM products WHERE id=$1) me
     WHERE p.id<>$1 AND p.approved AND p.active AND (p.brand = me.brand OR p.price BETWEEN me.price*0.6 AND me.price*1.4)
     ORDER BY (p.brand = me.brand) DESC, ABS(p.price-me.price) LIMIT 8`, [req.params.id]);
  res.json(rows);
}));

router.get('/:id([0-9]+)/reviews', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.id,r.rating,r.comment,r.created_at,split_part(u.name,' ',1) AS name,
     EXISTS(SELECT 1 FROM order_items oi JOIN orders o ON o.id=oi.order_id
            WHERE oi.product_id=r.product_id AND o.user_id=r.user_id AND o.status<>'cancelled') AS verified
     FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=$1 ORDER BY r.created_at DESC LIMIT 50`, [req.params.id]);
  res.json(rows);
}));

// One review per person per laptop; posting again updates it
router.post('/:id([0-9]+)/reviews', auth, wrap(async (req, res) => {
  const rating = Number(req.body.rating), comment = String(req.body.comment || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Choose a star rating from 1 to 5' });
  if (comment.length < 5 || comment.length > 500) return res.status(400).json({ error: 'Write 5 to 500 characters in your review' });
  const { rows: [p] } = await pool.query('SELECT vendor_id, name FROM products WHERE id=$1 AND approved AND active', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Laptop not found' });
  if (p.vendor_id === req.user.id) return res.status(400).json({ error: 'You cannot review your own laptop' });
  await pool.query(`INSERT INTO reviews(product_id,user_id,rating,comment) VALUES($1,$2,$3,$4)
    ON CONFLICT (product_id,user_id) DO UPDATE SET rating=$3, comment=$4, created_at=now()`, [req.params.id, req.user.id, rating, comment]);
  log(req.user.id, 'review', `left a ${rating}-star review on ${p.name}`, Number(req.params.id));
  res.json({ ok: true });
}));

// Like or unlike
router.post('/:id([0-9]+)/like', auth, wrap(async (req, res) => {
  const del = await pool.query('DELETE FROM likes WHERE user_id=$1 AND product_id=$2', [req.user.id, req.params.id]);
  if (!del.rowCount) await pool.query('INSERT INTO likes(user_id,product_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [req.user.id, req.params.id]);
  const { rows: [c] } = await pool.query('SELECT COUNT(*)::int AS n FROM likes WHERE product_id=$1', [req.params.id]);
  if (!del.rowCount) { const { rows: [lp] } = await pool.query('SELECT name FROM products WHERE id=$1', [req.params.id]); if (lp) log(req.user.id, 'like', `liked ${lp.name}`, Number(req.params.id)); }
  res.json({ liked: !del.rowCount, likes: c.n });
}));

// Delete a laptop. If it already has orders it is hidden instead, so order history and sales numbers stay correct.
router.delete('/:id', auth, role('vendor', 'admin'), wrap(async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'Laptop not found' });
  const { rows: [p] } = await pool.query('SELECT id, name, image_url FROM products WHERE id=$1 AND vendor_id=$2', [req.params.id, req.user.id]);
  if (!p) return res.status(404).json({ error: 'Laptop not found' });
  const { rows: [sold] } = await pool.query('SELECT 1 FROM order_items WHERE product_id=$1 LIMIT 1', [p.id]);
  if (sold) {
    await pool.query('UPDATE products SET active=false WHERE id=$1', [p.id]);
    return res.status(409).json({ error: 'This laptop already has orders, so it cannot be deleted. It is now hidden from the store instead.' });
  }
  await pool.query('DELETE FROM products WHERE id=$1', [p.id]);
  log(req.user.id, 'listing', `deleted laptop ${p.name}`);
  if (p.image_url) fs.unlink(path.join(__dirname, '../../uploads', path.basename(p.image_url)), () => {}); // remove the photo file too
  res.json({ ok: true });
}));
module.exports = router;