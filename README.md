# LaptopHub

A full-stack, multi-vendor laptop marketplace. Customers browse and buy laptops, verified dealers list their own, and the owner manages everything from an admin dashboard.

**Live demo:** https://YOUR-APP.onrender.com (the first visit can take about a minute to wake up, because it runs on a free plan)

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Customer | customer@example.com | (add here) |
| Dealer | dealer@example.com | (add here) |
| Admin | admin@example.com | (add here) |

## Features

- Three roles (customer, dealer, admin) with JWT authentication and role-based access control
- Product catalog with search, product pages, similar laptops, ratings and verified-purchase reviews, likes and sharing
- Cart, address book, transactional checkout (server-side prices, stock locking), coupons and a free-gift threshold, EMI calculator
- Customer account: profile, saved addresses, order history with status tracking, cancellation of pending orders
- Dealer panel: add, price, stock and hide laptops with photo upload (Cloudinary); owner approval before listings go live
- Owner dashboard: revenue history charts, customer and vendor pages (orders, products bought, sales), an activity feed, best sellers, coupons and order status
- Responsive, mobile-first interface with glassmorphism styling and automatic light/dark mode

## Tech stack

React 18, Vite, React Router, Bootstrap 5 | Node.js, Express.js | PostgreSQL | JWT, bcrypt, Helmet, rate limiting, Multer, Cloudinary, Nodemailer

36 REST API endpoints and 10 PostgreSQL tables.

## Run it locally

1. Create a PostgreSQL database and run `server/schema_full.sql`.
2. Server: `cd server`, copy `.env.example` to `.env`, fill it in, then `npm install` and `npm run dev`.
3. Website: `cd client`, then `npm install` and `npm run dev`. Open http://localhost:5173.

## Environment variables (server)

`DATABASE_URL`, `JWT_SECRET` (32+ characters), `CLIENT_URL`, `FREE_GIFT_MIN`, `CLOUDINARY_URL` (optional locally), `BREVO_API_KEY` and `MAIL_FROM_EMAIL` (password reset emails; use `SMTP_*` instead where SMTP is allowed)

The site records activity (orders, logins, listings, searches, laptop views) for the owner dashboard. No IP addresses are stored.

## Not included yet

Online payments (orders are saved as pending) and automated tests.