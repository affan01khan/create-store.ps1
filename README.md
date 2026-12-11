# E-Commerce Store

A dark, minimal online store inspired by independent label shops. Built for the Lahore Garrison University project *E-Commerce Website* (Affan Ahmed, Roll No. 059).

## Features
**Customers:** register / log in, browse, search, filter by category, sort, in-stock filter, cart (saved in browser), checkout with Cash on Delivery, order history and status, product reviews and ratings, events page.
**Admin:** dashboard (sales, orders, low stock, top products), add / edit / delete products and categories, update order status (cancelling restocks items), manage users and roles.

## New in v2
- Illustrated product visuals (tee, hoodie, cap, vinyl, mug...) generated automatically when a product has no picture.
- Admin can **upload pictures** (AI-generated or photos) per product; they are saved to `public/uploads`.
- Wishlist (heart on every product), related products, coupons (`WELCOME10`, `VOID20`), free delivery over 10,000 (otherwise 300).

## Tech stack
HTML, CSS, vanilla JavaScript (single-page app) · Node.js + Express · SQLite (better-sqlite3) · JWT cookie auth, bcrypt password hashing, Helmet, rate limiting.

## Run it (VS Code terminal, Windows PowerShell)
```powershell
.\setup.ps1
```
or manually: `npm install` then `npm start`. Open http://localhost:3000.

Default admin: `admin@store.com` / `admin123` (set in `.env` **before first run**, and change `JWT_SECRET`).
The database `store.db` is created and seeded automatically. Delete it to reset.

## Customise
- Store name and currency: `STORE_NAME`, `CURRENCY` in `.env`.
- Colours and fonts: variables at the top of `public/style.css`.
- Product images: paste an image URL in the admin product form (a placeholder is generated otherwise).

## Structure
```
server.js     API + auth + admin routes
db.js         schema and seed data
public/       index.html, style.css, app.js (storefront + admin UI)
```

## Security notes
Prices are always computed on the server, stock is checked inside a transaction, all output is HTML-escaped, and the admin API requires an admin session. For production, set a strong `JWT_SECRET`, serve over HTTPS, and add `secure: true` to the auth cookie.

## Future work
Online payments, courier tracking, email notifications, image uploads.
