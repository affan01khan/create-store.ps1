const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(process.env.DB_PATH || path.join(__dirname, 'store.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0), stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  image TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL,
  payment TEXT NOT NULL DEFAULT 'Cash on Delivery',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER, name TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), comment TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (product_id, user_id)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, date TEXT NOT NULL,
  venue TEXT NOT NULL, city TEXT DEFAULT '', lineup TEXT DEFAULT '', url TEXT DEFAULT ''
);
`);

function seed() {
  if (db.prepare('SELECT COUNT(*) c FROM users').get().c) return;
  const email = process.env.ADMIN_EMAIL || 'admin@store.com';
  const pass = process.env.ADMIN_PASSWORD || 'admin123';
  db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,'admin')")
    .run('Admin', email, bcrypt.hashSync(pass, 10));

  const cat = db.prepare('INSERT INTO categories(name) VALUES (?)');
  const ids = {};
  for (const n of ['Apparel', 'Accessories', 'Music', 'Home']) ids[n] = cat.run(n).lastInsertRowid;

  const prod = db.prepare('INSERT INTO products(name,description,price,stock,category_id) VALUES (?,?,?,?,?)');
  [
    ['Heavyweight Tee — Black', 'Boxy 280gsm cotton tee with a washed finish. Screen-printed chest logo.', 3500, 40, 'Apparel'],
    ['Oversized Hoodie — Charcoal', 'Brushed fleece interior, double-layer hood, embroidered sleeve detail.', 7800, 25, 'Apparel'],
    ['Track Jacket', 'Lightweight nylon shell with zip pockets and reflective trim.', 9500, 12, 'Apparel'],
    ['Cargo Pants — Off Black', 'Relaxed fit with six pockets and adjustable ankle toggles.', 8200, 18, 'Apparel'],
    ['Logo Cap', 'Six-panel unstructured cap, tonal embroidery, adjustable strap.', 2200, 60, 'Accessories'],
    ['Crossbody Bag', 'Water-resistant utility bag with two compartments.', 4800, 20, 'Accessories'],
    ['Enamel Pin Set', 'Set of three hard-enamel pins on a printed card.', 900, 100, 'Accessories'],
    ['Tote — Canvas', 'Thick canvas tote with inner pocket. Fits a 15" laptop.', 1800, 50, 'Accessories'],
    ['Vol. 01 — 12" Vinyl', 'Limited pressing, 180g black vinyl in a printed sleeve.', 5500, 30, 'Music'],
    ['Vol. 02 — 12" Vinyl', 'Second compilation. Includes download code.', 5500, 0, 'Music'],
    ['Slipmat Pair', 'Felt slipmats, 12", screen-printed on both sides.', 1500, 45, 'Music'],
    ['Ceramic Mug', 'Matte black 350ml mug, dishwasher safe.', 1400, 70, 'Home'],
    ['Poster — A2', 'Offset-printed A2 poster on 170gsm uncoated stock.', 1200, 80, 'Home'],
  ].forEach(([n, d, p, s, c]) => prod.run(n, d, p, s, ids[c]));

  const ev = db.prepare('INSERT INTO events(title,date,venue,city,lineup,url) VALUES (?,?,?,?,?,?)');
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  ev.run('Store Launch Night', day(14), 'The Warehouse', 'Lahore', 'DJ One, DJ Two b2b DJ Three, Guest', '');
  ev.run('Winter Pop-Up', day(45), 'Liberty Market', 'Lahore', 'Live merch drop, Open decks', '');
  ev.run('Drop 02 Showcase', day(80), 'Studio 7', 'Karachi', 'Resident DJs, Live set', '');
  ev.run('Opening Party', day(-60), 'Basement Club', 'Islamabad', 'Residents', '');
}
for (const c of ['discount INTEGER NOT NULL DEFAULT 0', 'shipping INTEGER NOT NULL DEFAULT 0', "payment_ref TEXT DEFAULT ''", 'paid INTEGER NOT NULL DEFAULT 0']) {
  try { db.exec(`ALTER TABLE orders ADD COLUMN ${c}`); } catch {}
}
db.exec("CREATE TABLE IF NOT EXISTS user_state (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, cart TEXT NOT NULL DEFAULT '[]', wish TEXT NOT NULL DEFAULT '[]')");
try { db.exec("ALTER TABLE events ADD COLUMN image TEXT DEFAULT ''"); } catch {}
db.exec("CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 90), active INTEGER NOT NULL DEFAULT 1, expires TEXT DEFAULT '', min_total INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0)");
for (const c of ['ALTER TABLE products ADD COLUMN active INTEGER NOT NULL DEFAULT 1', "ALTER TABLE orders ADD COLUMN coupon TEXT DEFAULT ''"]) { try { db.exec(c); } catch {} }
if (!db.prepare('SELECT 1 FROM coupons').get()) db.exec("INSERT INTO coupons(code,percent) VALUES ('WELCOME10',10),('VOID20',20)");
db.exec("CREATE TABLE IF NOT EXISTS user_state (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, cart TEXT NOT NULL DEFAULT '[]', wish TEXT NOT NULL DEFAULT '[]')");
try { db.exec("ALTER TABLE events ADD COLUMN image TEXT DEFAULT ''"); } catch {}
db.exec("CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 90), active INTEGER NOT NULL DEFAULT 1, expires TEXT DEFAULT '', min_total INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0)");
for (const c of ['ALTER TABLE products ADD COLUMN active INTEGER NOT NULL DEFAULT 1', "ALTER TABLE orders ADD COLUMN coupon TEXT DEFAULT ''"]) { try { db.exec(c); } catch {} }
if (!db.prepare('SELECT 1 FROM coupons').get()) db.exec("INSERT INTO coupons(code,percent) VALUES ('WELCOME10',10),('VOID20',20)");
seed();

module.exports = db;
