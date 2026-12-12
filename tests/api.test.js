// Automated API tests. Run with:  npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path'), os = require('node:os'), fs = require('node:fs');

const PORT = 3199, BASE = `http://localhost:${PORT}`;
const dbFile = path.join(os.tmpdir(), `store-test-${Date.now()}.db`);
let server;

const call = async (url, { method = 'GET', body, cookie } = {}) => {
  const r = await fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
  const set = r.headers.get('set-cookie');
  return { status: r.status, data, cookie: set ? set.split(';')[0] : undefined };
};
const order = (items, extra = {}) => ({ items, name: 'Tester', phone: '0300 1234567', address: 'Street 1', city: 'Lahore', ...extra });

before(async () => {
  server = spawn(process.execPath, ['server.js'], { stdio: 'ignore', env: { ...process.env, PORT, DB_PATH: dbFile, JWT_SECRET: 'test-secret', ADMIN_EMAIL: 'admin@test.com', ADMIN_PASSWORD: 'adminpass' } });
  for (let i = 0; i < 60; i++) { try { await fetch(BASE + '/healthz'); return; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  throw new Error('Server did not start');
});
after(() => { server.kill(); for (const s of ['', '-wal', '-shm']) fs.rmSync(dbFile + s, { force: true }); });

let user, admin, product;

test('TC01 config offers cash on delivery', async () => {
  const r = await call('/api/config'); assert.ok(r.data.pay.some((p) => p.id === 'cod'));
});
test('TC02 registration validates input', async () => {
  assert.equal((await call('/api/register', { method: 'POST', body: { name: 'A', email: 'bad', password: '123456' } })).status, 400);
  assert.equal((await call('/api/register', { method: 'POST', body: { name: 'A', email: 'a@a.com', password: '123' } })).status, 400);
});
test('TC03 register and log in', async () => {
  const r = await call('/api/register', { method: 'POST', body: { name: 'Test User', email: 'user@test.com', password: 'secret1' } });
  assert.equal(r.status, 200); user = r.cookie; assert.ok(user);
  assert.equal((await call('/api/register', { method: 'POST', body: { name: 'Dup', email: 'user@test.com', password: 'secret1' } })).status, 409);
});
test('TC04 wrong password is rejected', async () => {
  assert.equal((await call('/api/login', { method: 'POST', body: { email: 'user@test.com', password: 'nope' } })).status, 401);
});
test('TC05 product list, search and sort', async () => {
  const all = await call('/api/products'); assert.ok(all.data.length >= 10);
  product = all.data.find((p) => p.stock >= 5);
  assert.ok((await call('/api/products?q=hood')).data.every((p) => /hood/i.test(p.name + p.description)));
  const low = (await call('/api/products?sort=low')).data.map((p) => p.price); assert.deepEqual(low, [...low].sort((a, b) => a - b));
});
test('TC06 ordering requires login', async () => {
  assert.equal((await call('/api/orders', { method: 'POST', body: order([{ id: product.id, qty: 1 }]) })).status, 401);
});
test('TC07 order total uses coupon and delivery rule, and reduces stock', async () => {
  const sub = product.price * 2, disc = Math.round(sub * 0.1), ship = sub - disc >= 10000 ? 0 : 300;
  const r = await call('/api/orders', { method: 'POST', cookie: user, body: order([{ id: product.id, qty: 2 }], { coupon: 'WELCOME10' }) });
  assert.equal(r.status, 200);
  const mine = (await call('/api/orders', { cookie: user })).data;
  assert.equal(mine[0].total, sub - disc + ship);
  assert.equal((await call('/api/products/' + product.id)).data.stock, product.stock - 2);
});
test('TC08 cannot order more than stock or sold-out items', async () => {
  const soldOut = (await call('/api/products')).data.find((p) => p.stock === 0);
  assert.equal((await call('/api/orders', { method: 'POST', cookie: user, body: order([{ id: soldOut.id, qty: 1 }]) })).status, 400);
  assert.equal((await call('/api/orders', { method: 'POST', cookie: user, body: order([{ id: product.id, qty: 999 }]) })).status, 400);
});
test('TC09 digital payment needs a reference; unknown methods are refused', async () => {
  const items = [{ id: product.id, qty: 1 }];
  assert.equal((await call('/api/orders', { method: 'POST', cookie: user, body: order(items, { payment: 'jazzcash' }) })).status, 400);
  assert.equal((await call('/api/orders', { method: 'POST', cookie: user, body: order(items, { payment: 'bitcoin' }) })).status, 400);
  assert.equal((await call('/api/orders', { method: 'POST', cookie: user, body: order(items, { payment: 'jazzcash', ref: 'TID123456' }) })).status, 200);
});
test('TC10 customer can cancel a pending order and stock is restored', async () => {
  const before = (await call('/api/products/' + product.id)).data.stock;
  const id = (await call('/api/orders', { method: 'POST', cookie: user, body: order([{ id: product.id, qty: 1 }]) })).data.id;
  assert.equal((await call('/api/products/' + product.id)).data.stock, before - 1);
  assert.equal((await call(`/api/orders/${id}/cancel`, { method: 'POST', cookie: user })).status, 200);
  assert.equal((await call('/api/products/' + product.id)).data.stock, before);
});
test('TC11 customers cannot use the admin API', async () => {
  assert.equal((await call('/api/admin/stats', { cookie: user })).status, 403);
  assert.equal((await call('/api/admin/stats')).status, 401);
});
test('TC12 admin sees stats and can manage products', async () => {
  const l = await call('/api/login', { method: 'POST', body: { email: 'admin@test.com', password: 'adminpass' } });
  admin = l.cookie; assert.equal(l.data.user.role, 'admin');
  assert.ok((await call('/api/admin/stats', { cookie: admin })).data.orders >= 3);
  const c = await call('/api/admin/products', { method: 'POST', cookie: admin, body: { name: 'Test Item', price: 100, stock: 3 } });
  assert.equal(c.status, 200);
  assert.equal((await call('/api/admin/products', { method: 'POST', cookie: admin, body: { name: '', price: 1, stock: 1 } })).status, 400);
  assert.equal((await call('/api/admin/products/' + c.data.id, { method: 'DELETE', cookie: admin })).status, 200);
});
test('TC13 admin can update order status and export CSV', async () => {
  const o = (await call('/api/admin/orders', { cookie: admin })).data.find((x) => x.status !== 'cancelled');
  assert.equal((await call(`/api/admin/orders/${o.id}/status`, { method: 'PUT', cookie: admin, body: { status: 'shipped' } })).status, 200);
  assert.equal((await call(`/api/admin/orders/${o.id}/status`, { method: 'PUT', cookie: admin, body: { status: 'nonsense' } })).status, 400);
  const csv = await call('/api/admin/orders.csv', { cookie: admin });
  assert.equal(csv.status, 200); assert.match(csv.data, /id,date,customer/);
});
test('TC14 reviews need login and a valid rating', async () => {
  assert.equal((await call(`/api/products/${product.id}/reviews`, { method: 'POST', body: { rating: 5 } })).status, 401);
  assert.equal((await call(`/api/products/${product.id}/reviews`, { method: 'POST', cookie: user, body: { rating: 9 } })).status, 400);
  assert.equal((await call(`/api/products/${product.id}/reviews`, { method: 'POST', cookie: user, body: { rating: 5, comment: 'Great' } })).status, 200);
});

test('TC15 cart and wishlist belong to the account, not the browser', async () => {
  const b = (await call('/api/register', { method: 'POST', body: { name: 'B User', email: 'b@test.com', password: 'secret1' } })).cookie;
  assert.equal((await call('/api/state')).status, 401);
  const put = await call('/api/state', { method: 'PUT', cookie: user, body: { cart: [{ id: product.id, qty: 2, name: 'x', price: 1, stock: 5 }], wish: [product.id] } });
  assert.equal(put.status, 200);
  assert.equal((await call('/api/state', { cookie: user })).data.cart.length, 1);
  assert.deepEqual((await call('/api/state', { cookie: b })).data, { cart: [], wish: [] });
});

test('TC20 admin manages coupons; expired, inactive or too-small orders are refused', async () => {
  const mk = (b) => call('/api/admin/coupons', { method: 'POST', cookie: admin, body: b });
  assert.equal((await mk({ code: 'BAD CODE', percent: 10 })).status, 400);
  assert.equal((await mk({ code: 'FLASH50', percent: 50, min_total: 999999 })).status, 200);
  assert.equal((await mk({ code: 'FLASH50', percent: 50 })).status, 409);
  assert.equal((await mk({ code: 'OLD10', percent: 10, expires: '2020-01-01' })).status, 200);
  assert.equal((await call('/api/coupon/OLD10?sub=5000')).status, 400);
  assert.equal((await call('/api/coupon/FLASH50?sub=100')).status, 400);
  assert.equal((await call('/api/coupon/WELCOME10?sub=100')).status, 200);
  assert.equal((await call('/api/admin/coupons/FLASH50/active', { method: 'PUT', cookie: admin, body: { active: 0 } })).status, 200);
  assert.equal((await call('/api/coupon/FLASH50?sub=999999')).status, 400);
  assert.equal((await call('/api/admin/coupons/OLD10', { method: 'DELETE', cookie: admin })).status, 200);
  assert.equal((await call('/api/admin/coupons', { cookie: user })).status, 403);
});
test('TC21 hidden products leave the shop and cannot be ordered; stock and copy tools work', async () => {
  const id = (await call('/api/admin/products', { method: 'POST', cookie: admin, body: { name: 'Hidden Thing', price: 100, stock: 5 } })).data.id;
  assert.equal((await call(`/api/admin/products/${id}/active`, { method: 'PUT', cookie: admin, body: { active: 0 } })).status, 200);
  assert.ok(!(await call('/api/products')).data.some((p) => p.id === id));
  assert.ok((await call('/api/products?all=1', { cookie: admin })).data.some((p) => p.id === id));
  assert.equal((await call('/api/products/' + id)).status, 404);
  assert.equal((await call('/api/orders', { method: 'POST', cookie: user, body: order([{ id, qty: 1 }]) })).status, 400);
  assert.equal((await call(`/api/admin/products/${id}/duplicate`, { method: 'POST', cookie: admin })).status, 200);
  assert.equal((await call(`/api/admin/products/${id}/stock`, { method: 'PUT', cookie: admin, body: { stock: -1 } })).status, 400);
  assert.equal((await call(`/api/admin/products/${id}/stock`, { method: 'PUT', cookie: admin, body: { stock: 9 } })).status, 200);
});
test('TC22 dashboard statistics and customer-only count', async () => {
  const s = (await call('/api/admin/stats', { cookie: admin })).data;
  assert.ok(Array.isArray(s.daily) && s.recent.length >= 1 && s.avg > 0 && typeof s.unpaid.c === 'number');
  assert.ok(s.users >= 1);
  const users = (await call('/api/admin/users', { cookie: admin })).data;
  assert.ok(users.every((u) => typeof u.spent === 'number'));
});
