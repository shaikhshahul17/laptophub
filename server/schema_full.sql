-- Complete database for a NEW (empty) database, such as the one on Neon. Run it once in the Neon SQL Editor.
-- It already includes everything from the later updates (reviews, likes, addresses, password reset).
CREATE TABLE users (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, phone TEXT,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','vendor','admin')),
  created_at TIMESTAMPTZ DEFAULT now(), last_login_at TIMESTAMPTZ);
CREATE TABLE products (
  id SERIAL PRIMARY KEY, vendor_id INT NOT NULL REFERENCES users(id), name TEXT NOT NULL, brand TEXT,
  price NUMERIC(12,2) NOT NULL CHECK (price > 0), stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  specs TEXT, image_url TEXT, approved BOOLEAN DEFAULT false, active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE coupons (
  id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, percent_off INT NOT NULL CHECK (percent_off BETWEEN 1 AND 90),
  min_amount NUMERIC(12,2) DEFAULT 0, active BOOLEAN DEFAULT true, expires_at TIMESTAMPTZ);
CREATE TABLE orders (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id), subtotal NUMERIC(12,2) NOT NULL,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0, total NUMERIC(12,2) NOT NULL, coupon_code TEXT, free_gift TEXT, shipping_address TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','shipped','delivered','cancelled')),
  created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE order_items (
  id SERIAL PRIMARY KEY, order_id INT NOT NULL REFERENCES orders(id), product_id INT NOT NULL REFERENCES products(id),
  qty INT NOT NULL CHECK (qty > 0), price NUMERIC(12,2) NOT NULL);
CREATE TABLE password_resets (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE reviews (
  id SERIAL PRIMARY KEY, product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5), comment TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(), UNIQUE (product_id, user_id));
CREATE TABLE likes (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, product_id));
CREATE TABLE addresses (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT, full_name TEXT NOT NULL, phone TEXT NOT NULL, line1 TEXT NOT NULL, line2 TEXT,
  city TEXT NOT NULL, state TEXT NOT NULL, pincode TEXT NOT NULL, is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE activity (
  id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL, text TEXT NOT NULL, product_id INT REFERENCES products(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now());
-- Indexes for the queries the site runs most
CREATE INDEX idx_activity_created ON activity (id DESC);
CREATE INDEX idx_activity_user ON activity (user_id, id DESC);
CREATE INDEX idx_activity_type ON activity (type, id DESC);
CREATE INDEX idx_products_live ON products (approved, active, created_at DESC);
CREATE INDEX idx_orders_user ON orders (user_id, id DESC);
CREATE INDEX idx_order_items_order ON order_items (order_id);
CREATE INDEX idx_order_items_product ON order_items (product_id);
CREATE INDEX idx_reviews_product ON reviews (product_id);
CREATE INDEX idx_addresses_user ON addresses (user_id);