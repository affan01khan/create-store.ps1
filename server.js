require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
if (process.env.NODE_ENV === 'production' && SECRET === 'dev-secret-change-me') { console.error('Set JWT_SECRET before running in production'); process.exit(1); }
const STORE_NAME = process.env.STORE_NAME || 'VOID/STORE';
const CURRENCY = process.env.CURRENCY || 'PKR';
const PAY = { cod: { label: 'Cash on Delivery' } };
for (const [id, label, env, def] of [['jazzcash', 'JazzCash', 'PAY_JAZZCASH', '0300-0000000 (set in .env)'], ['easypaisa', 'Easypaisa', 'PAY_EASYPAISA', '0300-0000000 (set in .env)'], ['bank', 'Bank transfer', 'PAY_BANK', 'Bank / IBAN (set in .env)']])
  if (process.env[env] !== 'off') PAY[id] = { label, info: process.env[env] || def };
const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

const app = express();
app.set('trust proxy', 1);
const csp = helmet.contentSecurityPolicy.getDefaultDirectives();
csp['upgrade-insecure-requests'] = null;
csp['img-src'] = ["'self'", 'data:', 'https:'];
app.use(helmet({ contentSecurityPolicy: { directives: csp } }));
// image upload (admin): accepts a base64 data URL, saves it under public/uploads
app.post('/api/admin/upload', cookieParser(), express.json({ limit: '6mb' }), auth, adminOnly, (req, res) => {
  const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.data || ''));
  if (!m) return fail(res, 400, 'Upload a PNG, JPG, WEBP or GIF image');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 5 * 1024 * 1024) return fail(res, 400, 'Image must be under 5 MB');
  const dir = path.join(__dirname, 'public', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  fs.writeFileSync(path.join(dir, name), buf);
  res.json({ url: '/uploads/' + name });
});
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

// ---------- helpers ----------
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const int = (v) => Math.floor(Number(v));
const fail = (res, code, error) => res.status(code).json({ error });

function currentUser(req) {
  try {
    const t = jwt.verify(req.cookies.token, SECRET);
    return db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(t.id) || null;
  } catch { return null; }
}
function auth(req, res, next) {
  const u = currentUser(req);
  if (!u) return fail(res, 401, 'Please log in');
  req.user = u; next();
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return fail(res, 403, 'Admins only');
  next();
}
function setCookie(res, user) {
  const token = jwt.sign({ id: user.id }, SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 });
}
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { error: 'Too many attempts, try again later' } });

// ---------- public ----------
app.get('/healthz', (req, res) => res.send('ok'));
app.get('/api/config', (req, res) => res.json({ name: STORE_NAME, currency: CURRENCY, pay: Object.entries(PAY).map(([id, m]) => ({ id, ...m })) }));

app.post('/api/register', authLimiter, (req, res) => {
  const name = str(req.body.name, 80), email = str(req.body.email, 120).toLowerCase(), password = String(req.body.password || '');
  if (!name) return fail(res, 400, 'Name is required');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Enter a valid email');
  if (password.length < 6) return fail(res, 400, 'Password must be at least 6 characters');
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return fail(res, 409, 'Email already registered');
  const id = db.prepare("INSERT INTO users(name,email,password_hash) VALUES (?,?,?)").run(name, email, bcrypt.hashSync(password, 10)).lastInsertRowid;
  const user = { id, name, email, role: 'customer' };
  setCookie(res, user); res.json({ user });
});

app.post('/api/login', authLimiter, (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!row || !bcrypt.compareSync(String(req.body.password || ''), row.password_hash)) return fail(res, 401, 'Wrong email or password');
  setCookie(res, row);
  res.json({ user: { id: row.id, name: row.name, email: row.email, role: row.role } });
});

app.post('/api/logout', (req, res) => { res.clearCookie('token'); res.json({ ok: true }); });
app.get('/api/me', (req, res) => res.json({ user: currentUser(req) }));

// cart + wishlist belong to the signed-in account (never to the browser)
app.get('/api/state', auth, (req, res) => {
  const r = db.prepare('SELECT cart, wish FROM user_state WHERE user_id=?').get(req.user.id);
  res.json({ cart: JSON.parse(r ? r.cart : '[]'), wish: JSON.parse(r ? r.wish : '[]') });
});
app.put('/api/state', auth, (req, res) => {
  const cart = (Array.isArray(req.body.cart) ? req.body.cart : []).slice(0, 50)
    .map((i) => ({ id: int(i.id), qty: Math.max(1, Math.min(20, int(i.qty) || 1)), name: str(i.name, 120), price: int(i.price) || 0, image: str(i.image, 500), stock: int(i.stock) || 0 })).filter((i) => i.id > 0);
  const wish = (Array.isArray(req.body.wish) ? req.body.wish : []).slice(0, 200).map(int).filter((n) => n > 0);
  db.prepare('INSERT INTO user_state(user_id,cart,wish) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET cart=excluded.cart, wish=excluded.wish')
    .run(req.user.id, JSON.stringify(cart), JSON.stringify(wish));
  res.json({ ok: true });
});

app.get('/api/categories', (req, res) => res.json(db.prepare('SELECT * FROM categories ORDER BY name').all()));

app.get('/api/products', (req, res) => {
  const where = [], args = [];
  if (!(req.query.all === '1' && (currentUser(req) || {}).role === 'admin')) where.push('p.active = 1');
  if (req.query.q) { where.push('(p.name LIKE ? OR p.description LIKE ?)'); const q = `%${str(req.query.q, 60)}%`; args.push(q, q); }
  if (req.query.category) { where.push('p.category_id = ?'); args.push(int(req.query.category)); }
  if (req.query.instock === '1') where.push('p.stock > 0');
  const order = { new: 'p.id DESC', low: 'p.price ASC', high: 'p.price DESC', name: 'p.name ASC' }[req.query.sort] || 'p.id DESC';
  res.json(db.prepare(`SELECT p.*, c.name AS category,
      (SELECT ROUND(AVG(rating),1) FROM reviews WHERE product_id=p.id) AS rating
      FROM products p LEFT JOIN categories c ON c.id=p.category_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${order}`).all(...args));
});

app.get('/api/products/:id', (req, res) => {
  const p = db.prepare(`SELECT p.*, c.name AS category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=?`).get(int(req.params.id));
  if (!p || (!p.active && (currentUser(req) || {}).role !== 'admin')) return fail(res, 404, 'Product not found');
  p.reviews = db.prepare('SELECT r.rating,r.comment,r.created_at,u.name FROM reviews r JOIN users u ON u.id=r.user_id WHERE product_id=? ORDER BY r.id DESC').all(p.id);
  res.json(p);
});

app.post('/api/products/:id/reviews', auth, (req, res) => {
  const id = int(req.params.id), rating = int(req.body.rating);
  if (!db.prepare('SELECT 1 FROM products WHERE id=?').get(id)) return fail(res, 404, 'Product not found');
  if (!(rating >= 1 && rating <= 5)) return fail(res, 400, 'Rating must be 1 to 5');
  db.prepare(`INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (?,?,?,?)
    ON CONFLICT(product_id,user_id) DO UPDATE SET rating=excluded.rating, comment=excluded.comment`)
    .run(id, req.user.id, rating, str(req.body.comment, 500));
  res.json({ ok: true });
});

function couponFor(code, sub) {
  const c = db.prepare('SELECT * FROM coupons WHERE code=?').get(String(code || '').toUpperCase());
  if (!c || !c.active) return { error: 'Invalid coupon code' };
  if (c.expires && c.expires < new Date().toISOString().slice(0, 10)) return { error: 'This coupon has expired' };
  if (sub < c.min_total) return { error: `This coupon needs an order of at least ${c.min_total}` };
  return { c };
}
app.get('/api/coupon/:code', (req, res) => {
  const code = str(req.params.code, 20).toUpperCase();
  const r = couponFor(code, int(req.query.sub) || 0);
  r.error ? fail(res, 400, r.error) : res.json({ code, percent: r.c.percent });
});

app.get('/api/events', (req, res) => res.json(db.prepare('SELECT * FROM events ORDER BY date DESC').all()));

// ---------- orders ----------
app.post('/api/orders', auth, (req, res) => {
  const { items } = req.body;
  const name = str(req.body.name, 80), phone = str(req.body.phone, 30), address = str(req.body.address, 250), city = str(req.body.city, 60);
  if (!Array.isArray(items) || !items.length || items.length > 50) return fail(res, 400, 'Your cart is empty');
  if (!name || !phone || !address || !city) return fail(res, 400, 'Please fill in all delivery details');
  if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) return fail(res, 400, 'Enter a valid phone number');
  const payId = str(req.body.payment, 20) || 'cod', pay = Object.hasOwn(PAY, payId) ? PAY[payId] : null, ref = str(req.body.ref, 40);
  if (!pay) return fail(res, 400, 'Choose a payment method');
  if (payId !== 'cod' && ref.length < 4) return fail(res, 400, 'Enter your payment transaction ID');

  const place = db.transaction(() => {
    let total = 0; const lines = [];
    for (const it of items) {
      const qty = int(it.qty), p = db.prepare('SELECT * FROM products WHERE id=?').get(int(it.id));
      if (!p || !p.active || !(qty >= 1 && qty <= 20)) throw new Error('Invalid item in cart');
      if (p.stock < qty) throw new Error(p.stock ? `Only ${p.stock} left of ${p.name}` : `${p.name} is sold out`);
      total += p.price * qty; lines.push({ p, qty });
    }
    const code = str(req.body.coupon, 20).toUpperCase(); let pct = 0;
    if (code) { const r = couponFor(code, total); if (r.error) throw new Error(r.error); pct = r.c.percent; }
    const discount = Math.round(total * pct / 100), shipping = total - discount >= 10000 ? 0 : 300;
    const oid = db.prepare('INSERT INTO orders(user_id,total,discount,shipping,name,phone,address,city,payment,payment_ref) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(req.user.id, total - discount + shipping, discount, shipping, name, phone, address, city, pay.label, payId === 'cod' ? '' : ref).lastInsertRowid;
    if (code && pct) { db.prepare('UPDATE orders SET coupon=? WHERE id=?').run(code, oid); db.prepare('UPDATE coupons SET uses = uses + 1 WHERE code=?').run(code); }
    for (const { p, qty } of lines) {
      db.prepare('INSERT INTO order_items(order_id,product_id,name,price,qty) VALUES (?,?,?,?,?)').run(oid, p.id, p.name, p.price, qty);
      db.prepare('UPDATE products SET stock = stock - ? WHERE id=?').run(qty, p.id);
    }
    return oid;
  });
  try { res.json({ id: place() }); } catch (e) { fail(res, 400, e.message); }
});

const withItems = (orders) => orders.map((o) => ({ ...o, items: db.prepare('SELECT product_id,name,price,qty FROM order_items WHERE order_id=?').all(o.id) }));
app.get('/api/orders', auth, (req, res) =>
  res.json(withItems(db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(req.user.id))));

app.post('/api/orders/:id/cancel', auth, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(int(req.params.id), req.user.id);
  if (!o) return fail(res, 404, 'Order not found');
  if (o.status !== 'pending') return fail(res, 400, 'Only pending orders can be cancelled');
  db.transaction(() => {
    for (const i of db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id))
      db.prepare('UPDATE products SET stock = stock + ? WHERE id=?').run(i.qty, i.product_id);
    db.prepare("UPDATE orders SET status='cancelled' WHERE id=?").run(o.id);
  })();
  res.json({ ok: true });
});

// ---------- admin ----------
const admin = express.Router();
admin.use(auth, adminOnly);

admin.get('/stats', (req, res) => {
  res.json({
    sales: db.prepare("SELECT COALESCE(SUM(total),0) v FROM orders WHERE status!='cancelled'").get().v,
    orders: db.prepare('SELECT COUNT(*) v FROM orders').get().v,
    pending: db.prepare("SELECT COUNT(*) v FROM orders WHERE status='pending'").get().v,
    users: db.prepare("SELECT COUNT(*) v FROM users WHERE role='customer'").get().v,
    products: db.prepare('SELECT COUNT(*) v FROM products').get().v,
    lowStock: db.prepare('SELECT id,name,stock FROM products WHERE stock <= 5 ORDER BY stock').all(),
    top: db.prepare(`SELECT oi.name, SUM(oi.qty) qty, SUM(oi.qty*oi.price) revenue FROM order_items oi
      JOIN orders o ON o.id=oi.order_id WHERE o.status!='cancelled' GROUP BY oi.name ORDER BY qty DESC LIMIT 5`).all(),
    byStatus: db.prepare('SELECT status, COUNT(*) n FROM orders GROUP BY status').all(),
    daily: db.prepare("SELECT substr(created_at,1,10) d, SUM(total) v, COUNT(*) n FROM orders WHERE status!='cancelled' AND created_at >= date('now','-13 days') GROUP BY d").all(),
    avg: db.prepare("SELECT COALESCE(ROUND(AVG(total)),0) v FROM orders WHERE status!='cancelled'").get().v,
    unpaid: db.prepare("SELECT COUNT(*) c, COALESCE(SUM(total),0) s FROM orders WHERE paid=0 AND status!='cancelled'").get(),
    recent: db.prepare('SELECT id,name,total,status,created_at FROM orders ORDER BY id DESC LIMIT 6').all(),
  });
});

function productBody(b) {
  const name = str(b.name, 120), price = int(b.price), stock = int(b.stock);
  if (!name) throw new Error('Name is required');
  if (!(price >= 0)) throw new Error('Price must be 0 or more');
  if (!(stock >= 0)) throw new Error('Stock must be 0 or more');
  return [name, str(b.description, 2000), price, stock, int(b.category_id) || null, str(b.image, 500)];
}
admin.post('/products', (req, res) => {
  try { res.json({ id: db.prepare('INSERT INTO products(name,description,price,stock,category_id,image) VALUES (?,?,?,?,?,?)').run(...productBody(req.body)).lastInsertRowid }); }
  catch (e) { fail(res, 400, e.message); }
});
admin.put('/products/:id', (req, res) => {
  try { db.prepare('UPDATE products SET name=?,description=?,price=?,stock=?,category_id=?,image=? WHERE id=?').run(...productBody(req.body), int(req.params.id)); res.json({ ok: true }); }
  catch (e) { fail(res, 400, e.message); }
});
admin.delete('/products/:id', (req, res) => { db.prepare('DELETE FROM products WHERE id=?').run(int(req.params.id)); res.json({ ok: true }); });

admin.post('/categories', (req, res) => {
  const name = str(req.body.name, 60);
  if (!name) return fail(res, 400, 'Name is required');
  try { res.json({ id: db.prepare('INSERT INTO categories(name) VALUES (?)').run(name).lastInsertRowid }); }
  catch { fail(res, 409, 'Category already exists'); }
});
admin.delete('/categories/:id', (req, res) => { db.prepare('DELETE FROM categories WHERE id=?').run(int(req.params.id)); res.json({ ok: true }); });

admin.get('/orders', (req, res) =>
  res.json(withItems(db.prepare('SELECT o.*, u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC').all())));
admin.get('/orders.csv', (req, res) => {
  const q = (v) => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const head = ['id', 'date', 'customer', 'email', 'phone', 'city', 'address', 'payment', 'payment_ref', 'paid', 'status', 'discount', 'shipping', 'total'];
  const rows = db.prepare('SELECT o.*, u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id').all();
  const csv = [head.join(',')].concat(rows.map((o) => [o.id, o.created_at, o.name, o.email, o.phone, o.city, o.address, o.payment, o.payment_ref, o.paid ? 'yes' : 'no', o.status, o.discount, o.shipping, o.total].map(q).join(','))).join('\r\n');
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="orders.csv"' }).send('\ufeff' + csv);
});
admin.put('/orders/:id/status', (req, res) => {
  const status = str(req.body.status, 20), id = int(req.params.id);
  if (!STATUSES.includes(status)) return fail(res, 400, 'Invalid status');
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  if (!o) return fail(res, 404, 'Order not found');
  if (o.status === 'cancelled') return fail(res, 400, 'Cancelled orders cannot be changed');
  db.transaction(() => {
    if (status === 'cancelled')
      for (const i of db.prepare('SELECT * FROM order_items WHERE order_id=?').all(id))
        db.prepare('UPDATE products SET stock = stock + ? WHERE id=?').run(i.qty, i.product_id);
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, id);
  })();
  res.json({ ok: true });
});

admin.put('/orders/:id/paid', (req, res) => {
  db.prepare('UPDATE orders SET paid=? WHERE id=?').run(req.body.paid ? 1 : 0, int(req.params.id)); res.json({ ok: true });
});

admin.put('/products/:id/active', (req, res) => { db.prepare('UPDATE products SET active=? WHERE id=?').run(req.body.active ? 1 : 0, int(req.params.id)); res.json({ ok: true }); });
admin.put('/products/:id/stock', (req, res) => {
  const n = int(req.body.stock);
  if (!(n >= 0)) return fail(res, 400, 'Stock must be 0 or more');
  db.prepare('UPDATE products SET stock=? WHERE id=?').run(n, int(req.params.id)); res.json({ ok: true });
});
admin.post('/products/:id/duplicate', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(int(req.params.id));
  if (!p) return fail(res, 404, 'Product not found');
  res.json({ id: db.prepare('INSERT INTO products(name,description,price,stock,category_id,image,active) VALUES (?,?,?,?,?,?,0)').run(p.name + ' (copy)', p.description, p.price, p.stock, p.category_id, p.image).lastInsertRowid });
});

admin.get('/coupons', (req, res) => res.json(db.prepare('SELECT * FROM coupons ORDER BY code').all()));
admin.post('/coupons', (req, res) => {
  const code = str(req.body.code, 20).toUpperCase(), percent = int(req.body.percent), min = int(req.body.min_total) || 0, exp = str(req.body.expires, 10);
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return fail(res, 400, 'Code must be 3 to 20 letters or numbers');
  if (!(percent >= 1 && percent <= 90)) return fail(res, 400, 'Discount must be 1 to 90 percent');
  if (min < 0 || (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp))) return fail(res, 400, 'Check the minimum order and expiry date');
  if (db.prepare('SELECT 1 FROM coupons WHERE code=?').get(code)) return fail(res, 409, 'That code already exists');
  db.prepare('INSERT INTO coupons(code,percent,min_total,expires) VALUES (?,?,?,?)').run(code, percent, min, exp); res.json({ ok: true });
});
admin.put('/coupons/:code/active', (req, res) => { db.prepare('UPDATE coupons SET active=? WHERE code=?').run(req.body.active ? 1 : 0, str(req.params.code, 20).toUpperCase()); res.json({ ok: true }); });
admin.delete('/coupons/:code', (req, res) => { db.prepare('DELETE FROM coupons WHERE code=?').run(str(req.params.code, 20).toUpperCase()); res.json({ ok: true }); });

admin.get('/users', (req, res) => res.json(db.prepare(`SELECT u.id,u.name,u.email,u.role,u.created_at,
  (SELECT COUNT(*) FROM orders WHERE user_id=u.id) AS orders,
  (SELECT COALESCE(SUM(total),0) FROM orders WHERE user_id=u.id AND status!='cancelled') AS spent FROM users u ORDER BY u.id`).all()));
admin.put('/users/:id/role', (req, res) => {
  const role = req.body.role === 'admin' ? 'admin' : 'customer', id = int(req.params.id);
  if (id === req.user.id) return fail(res, 400, "You can't change your own role");
  db.prepare('UPDATE users SET role=? WHERE id=?').run(role, id); res.json({ ok: true });
});
admin.delete('/users/:id', (req, res) => {
  const id = int(req.params.id);
  if (id === req.user.id) return fail(res, 400, "You can't delete yourself");
  if (db.prepare('SELECT 1 FROM orders WHERE user_id=?').get(id)) return fail(res, 400, 'User has orders and cannot be deleted');
  db.prepare('DELETE FROM users WHERE id=?').run(id); res.json({ ok: true });
});
app.use('/api/admin', admin);

app.use('/api', (req, res) => fail(res, 404, 'Not found'));
app.use((err, req, res, next) => { console.error(err); fail(res, 500, 'Server error'); });

app.listen(PORT, () => console.log(`${STORE_NAME} running at http://localhost:${PORT}`));
