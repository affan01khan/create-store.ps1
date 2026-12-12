# E-Commerce Store

A responsive online store with customer accounts, cart, checkout with local payment methods, order tracking and an admin dashboard. Built as the *E-Commerce Website* project at Lahore Garrison University (Affan Ahmed, Roll No. 059). Design inspired by independent label shops.

![Home page](docs/screenshots/home.png)

## Features
**Customers**
- Register, log in, order history, cancel pending orders
- Browse, search, filter by category, sort, in-stock filter
- Cart and wishlist saved per account, coupon codes (`WELCOME10`, `VOID20`), free delivery over 10,000
- Checkout with Cash on Delivery, JazzCash, Easypaisa or bank transfer (with transaction ID)
- Product reviews and ratings, related products, events page

**Admin** (`/#/admin`)
- Dashboard: sales chart, orders, average order, awaiting payment, low stock, top products
- Coupon manager (expiry, minimum order), hide or copy products, edit stock inline, order filters, printable invoices
- Add, edit, delete products and categories, upload product pictures
- Update order status (cancelling restocks), mark orders paid, export orders to CSV
- Manage users and roles

## Tech stack
HTML, CSS, vanilla JavaScript SPA, Node.js + Express, SQLite (better-sqlite3), bcrypt, JWT cookie sessions, Helmet, rate limiting. Tests use the built-in Node test runner.

## Quick start
```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm start                # http://localhost:3000
```
Windows shortcut: `.\setup.ps1`. Optional sample data: `node seed-more.js`.

## Configuration (`.env`)
| Variable | Purpose |
|----------|---------|
| `PORT`, `STORE_NAME`, `CURRENCY` | Basic settings |
| `JWT_SECRET` | Secret that signs login cookies (use a long random value) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin account created on first run |
| `PAY_JAZZCASH`, `PAY_EASYPAISA`, `PAY_BANK` | Payment details shown at checkout (`off` hides a method) |
| `DB_PATH` | Optional database file location |

## Testing
```bash
npm test
```
18 automated API tests cover accounts, pricing, stock, payments, permissions and exports. See [docs/TEST-CASES.md](docs/TEST-CASES.md).

## Documentation
- [System design, ER diagram and use cases](docs/DESIGN.md)
- [Test cases](docs/TEST-CASES.md)
- [Deploying online](docs/DEPLOY.md)

## Project structure
```
server.js        API, auth, admin routes
db.js            schema and seed data
seed-more.js     extra sample products and image files
public/          storefront and admin UI (index.html, style.css, app.js)
tests/           automated API tests
docs/            design, test cases, deployment guide
```

## Roadmap
Online card payments through a gateway, order confirmation emails, courier tracking, PostgreSQL for production.
