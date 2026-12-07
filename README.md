# LaptopHub setup
1. Create a database: `createdb laptop_store && psql laptop_store -f server/schema.sql`
2. Server: `cd server && cp .env.example .env` (edit values, set a long random JWT_SECRET) then `npm install && npm run dev`
3. Client: `cd client && npm install && npm run dev` and open http://localhost:5173
4. Register on the site, then in psql run: `UPDATE users SET role='admin' WHERE email='your@email.com';`
Production: serve over HTTPS, run `npm run build` in client, and host behind a reverse proxy (Nginx) with the API.
