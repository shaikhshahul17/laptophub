const jwt = require('jsonwebtoken');
// Lets async route handlers send errors to the central error handler
exports.wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
exports.bad = (msg) => Object.assign(new Error(msg), { bad: true });
exports.auth = (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Please log in' }); }
};
exports.role = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed' });
