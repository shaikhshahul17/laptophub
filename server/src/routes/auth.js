const router = require('express').Router(), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const pool = require('../db'); const { wrap } = require('../middleware');
const crypto = require('crypto'); const { sendMail } = require('../mailer'); const { log } = require('./activity');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex'); // only the hash of a reset token is stored
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const pub = (u) => ({ id: u.id, name: u.name, role: u.role });

router.post('/register', wrap(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8)
    return res.status(400).json({ error: 'Enter a name, a valid email and a password of 8+ characters' });
  const safeRole = role === 'vendor' ? 'vendor' : 'customer'; // nobody can self-register as admin
  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows: [u] } = await pool.query(
      'INSERT INTO users(name,email,password_hash,role) VALUES($1,lower($2),$3,$4) RETURNING *', [name, email, hash, safeRole]);
    log(u.id, 'register', `created a ${safeRole === 'vendor' ? 'dealer' : 'customer'} account`);
    res.json({ token: sign(u), user: pub(u) });
  } catch (e) { if (e.code === '23505') return res.status(400).json({ error: 'Email already registered' }); throw e; }
}));

router.post('/login', wrap(async (req, res) => {
  const { rows: [u] } = await pool.query('SELECT * FROM users WHERE email=lower($1)', [req.body.email || '']);
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password_hash)))
    return res.status(401).json({ error: 'Wrong email or password' });
  pool.query('UPDATE users SET last_login_at=now() WHERE id=$1', [u.id]).catch(() => {}); // never blocks the login
  log(u.id, 'login', 'logged in');
  res.json({ token: sign(u), user: pub(u) });
}));

// Forgot password: always gives the same answer, so nobody can find out which emails have accounts
router.post('/forgot', wrap(async (req, res) => {
  const { rows: [u] } = await pool.query('SELECT id,name,email FROM users WHERE email=lower($1)', [String(req.body.email || '')]);
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('DELETE FROM password_resets WHERE user_id=$1', [u.id]);
    await pool.query("INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES($1,$2,now() + interval '30 minutes')", [u.id, sha(token)]);
    const link = `${process.env.CLIENT_URL}/reset-password?token=${token}`;
    sendMail(u.email, 'Reset your LaptopHub password',
      `Hi ${u.name},\n\nOpen this link to choose a new password (it works for 30 minutes):\n${link}\n\nIf you did not ask for this, ignore this email.`)
      .catch((e) => console.error('Email failed:', e.message));
  }
  res.json({ ok: true });
}));

router.post('/reset', wrap(async (req, res) => {
  const { token, password } = req.body;
  if ((password || '').length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  const { rows: [r] } = await pool.query('SELECT user_id FROM password_resets WHERE token_hash=$1 AND expires_at>now()', [sha(String(token || ''))]);
  if (!r) return res.status(400).json({ error: 'This reset link is invalid or has expired' });
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(password, 12), r.user_id]);
  await pool.query('DELETE FROM password_resets WHERE user_id=$1', [r.user_id]); // a link works only once
  res.json({ ok: true });
}));
module.exports = router;