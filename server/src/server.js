require('dotenv').config();
const express = require('express'), helmet = require('helmet'), cors = require('cors'), rateLimit = require('express-rate-limit');
const path = require('path'), fs = require('fs');
if (process.env.NODE_ENV === 'production' && (process.env.JWT_SECRET || '').length < 32)
  throw new Error('Set JWT_SECRET to a random text of 32 or more characters');
const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1)); // proxies in front of the server (hosting, and Vercel when it forwards /api), so rate limiting sees the real visitor address
fs.mkdirSync(path.join(__dirname, '../uploads'), { recursive: true }); // local photo folder (used only when Cloudinary is not set)
app.use(helmet({ contentSecurityPolicy: { directives: {
  styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
  imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'] } } }));
if (process.env.CLIENT_URL) app.use(cors({ origin: process.env.CLIENT_URL })); // only needed when the website is hosted on a different address
app.use(express.json({ limit: '100kb' }));
app.use('/api/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50 }), require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/account', require('./routes/account'));
app.use('/api/activity', require('./routes/activity'));
app.use('/api/admin', require('./routes/admin'));

// Online: this same server also serves the built website, so there is one address and no CORS setup
const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res, next) => (req.path.startsWith('/api') ? next() : res.sendFile(path.join(dist, 'index.html'))));
}
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Something went wrong' }); });
app.listen(process.env.PORT || 4000, () => console.log('API running'));