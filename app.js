(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
let CONFIG = { name: 'STORE', currency: 'PKR' };
let user = null;
let cart = [], wish = [], coupon = null;
// cart and wishlist are stored per account (or 'guest'), so users sharing a browser never see each other's items
const skey = (n) => `${n}:${user ? user.id : 'guest'}`;
const sload = (n) => { try { return JSON.parse(localStorage.getItem(skey(n)) || '[]'); } catch { return []; } };
function totals() {
  const sub = cart.reduce((a, i) => a + i.price * i.qty, 0), disc = coupon ? Math.round(sub * coupon.percent / 100) : 0;
  const ship = !sub || sub - disc >= 10000 ? 0 : 300;
  return { sub, disc, ship, total: sub - disc + ship };
}
const summary = (t) => `<div class="tl"><span class="dim">Subtotal</span><span>${money(t.sub)}</span></div>${t.disc ? `<div class="tl acc"><span>Coupon ${esc(coupon.code)} (−${coupon.percent}%)</span><span>−${money(t.disc)}</span></div>` : ''}
  <div class="tl"><span class="dim">Delivery</span><span>${t.ship ? money(t.ship) : 'Free'}</span></div><div class="tl big"><span>Total</span><span>${money(t.total)}</span></div>`;
function readImage(file) { // resize to max 1000px JPEG before upload
  return new Promise((ok, no) => {
    const fr = new FileReader();
    fr.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.86)); }; img.onerror = () => no(new Error('Not an image')); img.src = fr.result; };
    fr.onerror = () => no(new Error('Could not read file')); fr.readAsDataURL(file);
  });
}

// ---------- utils ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `${CONFIG.currency} ${Number(n).toLocaleString('en-US')}`;
const fmtDate = (d) => new Date(d + (d.length === 10 ? 'T00:00:00' : 'Z')).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
async function api(path, method = 'GET', body) {
  const r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }
const SHAPES = {
  tee: 'M120 90L160 70Q200 100 240 70L280 90L335 150L295 185L270 165V320H130V165L105 185L65 150Z',
  hoodie: 'M120 95L160 75Q200 115 240 75L280 95L350 255L310 270L270 175V325H130V175L90 270L50 255ZM160 75Q200 10 240 75Q200 120 160 75Z',
  jacket: 'M120 90L160 70L200 100L240 70L280 90L350 255L310 270L270 175V325H130V175L90 270L50 255ZM200 100V325',
  pants: 'M130 60H270L298 335H215L200 160L185 335H102Z',
  cap: 'M85 245Q85 125 200 125Q315 125 315 245ZM285 245Q380 250 345 285Q300 280 265 262Z',
  bag: 'M105 150H295V320H105ZM140 150Q200 30 260 150M105 210H295',
  pin: 'M200 90L225 150L290 155L240 200L255 265L200 232L145 265L160 200L110 155L175 150Z',
  tote: 'M105 140H295L305 330H95ZM150 140Q150 60 200 60Q250 60 250 140',
  vinyl: 'M200 60A140 140 0 1 0 200.1 60ZM200 150A50 50 0 1 0 200.1 150ZM200 193A7 7 0 1 0 200.1 193Z',
  mug: 'M115 130H280V295Q280 335 245 335H150Q115 335 115 295ZM280 165Q350 170 340 235Q330 275 280 268',
  poster: 'M115 55H285V345H115ZM145 95H255M145 125H225M145 290H255M145 315H200',
  box: 'M200 70L320 130V270L200 330L80 270V130ZM80 130L200 190L320 130M200 190V330',
};
function art(p) { // generated product illustration, used when a product has no uploaded image
  const n = (p.name || '').toLowerCase(), h = (p.id * 47) % 360;
  const kind = /hood/.test(n) ? 'hoodie' : /jacket/.test(n) ? 'jacket' : /pant|cargo/.test(n) ? 'pants' : /tee|shirt/.test(n) ? 'tee' : /cap|hat/.test(n) ? 'cap'
    : /tote/.test(n) ? 'tote' : /bag/.test(n) ? 'bag' : /pin/.test(n) ? 'pin' : /vinyl|vol\.|slipmat|record/.test(n) ? 'vinyl' : /mug|cup/.test(n) ? 'mug' : /poster|print/.test(n) ? 'poster' : 'box';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="hsl(${h},35%,18%)"/><stop offset="1" stop-color="hsl(${h},30%,3%)"/></radialGradient></defs>
  <rect width="400" height="400" fill="url(#g)"/><g stroke="hsl(${h},30%,22%)" stroke-width="1">${[1,2,3,4,5,6,7].map((i) => `<path d="M${i * 50} 0V400M0 ${i * 50}H400"/>`).join('')}</g>
  <path d="${SHAPES[kind]}" transform="translate(6 8)" fill="hsl(${h},60%,60%)" opacity=".18"/>
  <path d="${SHAPES[kind]}" fill="hsl(${h},25%,11%)" stroke="hsl(${h},70%,72%)" stroke-width="3" stroke-linejoin="round" fill-rule="evenodd"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
const imgOf = (p) => p.image || art(p);
const saveCart = () => { localStorage.setItem(skey('cart'), JSON.stringify(cart)); $('#cartLink').textContent = `Cart [${cart.reduce((a, i) => a + i.qty, 0)}]`; };
const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
const go = (h) => { location.hash = h; };
const view = (html) => { app.innerHTML = html; window.scrollTo(0, 0); app.focus({ preventScroll: true }); };

function card(p) {
  const tag = p.stock === 0 ? '<span class="tag out">Sold out</span>' : p.stock <= 5 ? `<span class="tag">Only ${p.stock} left</span>` : '';
  return `<div class="card"><a href="#/product/${p.id}"><div class="img"><img src="${imgOf(p)}" alt="${esc(p.name)}" loading="lazy">${tag}</div>
    <div class="meta"><span>${esc(p.name)}</span><span class="price">${money(p.price)}</span></div></a>
    <button class="heart ${wish.includes(p.id) ? 'on' : ''}" data-act="wish" data-id="${p.id}" aria-label="Save to wishlist">♥</button></div>`;
}
function eventRow(e) {
  const inner = `<div class="mono dim">${fmtDate(e.date)}</div><div><div class="t">${esc(e.title)}</div><div class="lineup">${esc(e.lineup)}</div></div><div class="mono">${esc(e.venue)}${e.city ? ', ' + esc(e.city) : ''}</div>`;
  return e.url ? `<a class="item" href="${esc(e.url)}" target="_blank" rel="noopener">${inner}</a>` : `<div class="item">${inner}</div>`;
}

// ---------- pages ----------
async function home() {
  const [products, events, cats] = await Promise.all([api('/products?sort=new'), api('/events'), api('/categories')]);
  const today = new Date().toISOString().slice(0, 10);
  const next = events.filter((e) => e.date >= today).reverse().slice(0, 3);
  view(`<section class="hero2"><div><div class="mono dim" style="font-size:12px;text-transform:uppercase;margin-bottom:14px">New season drop</div>
    <h1>Streetwear, accessories and music, made to be worn.</h1>
    <p class="dim" style="max-width:440px;margin:16px 0 26px">Shop the latest drops with free delivery on larger orders. Pay by cash on delivery, JazzCash, Easypaisa or bank transfer.</p>
    <div class="inline"><a class="btn" href="#/shop">Shop now</a><a class="btn ghost" href="#/events">View events</a></div></div>
    <div class="heroart">${products.slice(0, 3).map((p) => `<a href="#/product/${p.id}"><img src="${imgOf(p)}" alt="${esc(p.name)}"></a>`).join('')}</div></section>
    <div class="strip"><div><b>Free delivery</b>On orders over ${money(10000)}</div><div><b>Cash on delivery</b>Pay when it arrives</div><div><b>Welcome10</b>10% off your first order</div><div><b>Track orders</b>From your account</div></div>
    <div class="kicker"><span>Shop by category</span></div><div class="tiles">${cats.map((c) => { const p = products.find((x) => x.category_id === c.id); return `<a class="tile" href="#/shop?cat=${c.id}">${p ? `<img src="${imgOf(p)}" alt="">` : ''}<span>${esc(c.name)}</span></a>`; }).join('')}</div>
    <div class="kicker"><span>New drops</span><a href="#/shop">View all →</a></div>
    <div class="grid">${products.slice(0, 8).map(card).join('')}</div>
    ${next.length ? `<div class="kicker"><span>/ coming soon</span><a href="#/events">All events →</a></div><div class="list">${next.map(eventRow).join('')}</div>` : ''}`);
}

async function shop(params) {
  const q = params.get('q') || '', cat = params.get('cat') || '', sort = params.get('sort') || 'new', instock = params.get('instock') || '';
  const qs = new URLSearchParams({ q, category: cat, sort, instock });
  const [cats, products] = await Promise.all([api('/categories'), api('/products?' + qs)]);
  const link = (o) => '#/shop?' + new URLSearchParams({ q, cat, sort, instock, ...o }).toString();
  view(`<h1 class="page-title">Shop</h1>
    <div class="filters">
      <input id="q" type="search" placeholder="Search products" value="${esc(q)}" aria-label="Search products">
      <select id="sort" aria-label="Sort">${[['new', 'Newest'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['name', 'Name A–Z']].map(([v, t]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <a class="pill ${instock ? 'on' : ''}" href="${link({ instock: instock ? '' : '1' })}">In stock</a>
    </div>
    <div class="filters"><a class="pill ${!cat ? 'on' : ''}" href="${link({ cat: '' })}">All</a>${cats.map((c) => `<a class="pill ${String(c.id) === cat ? 'on' : ''}" href="${link({ cat: c.id })}">${esc(c.name)}</a>`).join('')}</div>
    ${products.length ? `<div class="grid">${products.map(card).join('')}</div>` : '<p class="dim mono">No products match your search.</p>'}`);
  let t;
  $('#q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => go(link({ q: e.target.value })), 400); });
  $('#q').addEventListener('keydown', (e) => e.key === 'Enter' && (clearTimeout(t), go(link({ q: e.target.value }))));
  $('#sort').addEventListener('change', (e) => go(link({ sort: e.target.value })));
  const el = $('#q'); if (q) { el.focus(); el.setSelectionRange(q.length, q.length); }
}

async function product(id) {
  const p = await api('/products/' + id);
  const avg = p.reviews.length ? p.reviews.reduce((a, r) => a + r.rating, 0) / p.reviews.length : 0;
  view(`<div class="pd"><div class="img"><img src="${imgOf(p)}" alt="${esc(p.name)}"></div>
    <div><a class="mono dim" href="#/shop">← Shop${p.category ? ' / ' + esc(p.category) : ''}</a>
    <h1>${esc(p.name)}</h1><div class="mono" style="font-size:22px">${money(p.price)}</div>
    ${p.reviews.length ? `<p><span class="stars">${stars(avg)}</span> <span class="dim mono">${avg.toFixed(1)} (${p.reviews.length})</span></p>` : ''}
    <p class="dim">${esc(p.description)}</p>
    ${p.stock > 0 ? `<p class="mono ${p.stock <= 5 ? 'acc' : 'dim'}">${p.stock <= 5 ? `Only ${p.stock} left` : 'In stock'}</p>
      <div class="inline"><div class="qty"><button data-act="dec" aria-label="Decrease">−</button><span id="qv">1</span><button data-act="inc" data-max="${p.stock}" aria-label="Increase">+</button></div>
      <button class="btn" data-act="add" data-id="${p.id}">Add to cart</button></div>` : '<p class="mono">Sold out</p>'}
    </div></div>
    <div class="kicker"><span>/ reviews</span></div>
    <div class="cols"><div>${p.reviews.map((r) => `<div class="review"><span class="stars">${stars(r.rating)}</span> <span class="mono dim">${esc(r.name)}</span><div>${esc(r.comment)}</div></div>`).join('') || '<p class="dim">No reviews yet.</p>'}</div>
    <div>${user ? `<form class="form" data-form="review" data-id="${p.id}"><label for="rt">Rating</label><select id="rt" name="rating">${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).join('')}</select>
      <label for="rc">Comment</label><textarea id="rc" name="comment" rows="3" maxlength="500"></textarea><div class="msg"></div><button class="btn ghost">Post review</button></form>` : '<p class="dim"><a class="acc" href="#/login">Log in</a> to leave a review.</p>'}</div></div>`);
  if (p.category_id) {
    const rel = (await api('/products?category=' + p.category_id)).filter((x) => x.id !== p.id).slice(0, 4);
    if (rel.length) app.insertAdjacentHTML('beforeend', `<div class="kicker"><span>/ you may also like</span></div><div class="grid">${rel.map(card).join('')}</div>`);
  }
  window.__product = p;
}

async function wishlist() {
  const list = (await api('/products')).filter((p) => wish.includes(p.id));
  view(`<h1 class="page-title">Wishlist</h1>${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : '<p class="dim mono">Nothing saved yet. Tap ♥ on a product.</p>'}`);
}

function cartPage() {
  if (!cart.length) return view('<h1 class="page-title">Cart</h1><p class="dim mono">Your cart is empty.</p><a class="btn" href="#/shop">Continue shopping</a>');
  const t = totals(), total = t.total;
  view(`<h1 class="page-title">Cart</h1><div class="list">${cart.map((i) => `<div class="cartline">
    <img src="${i.image || art(i)}" alt=""><a href="#/product/${i.id}">${esc(i.name)}<div class="mono dim">${money(i.price)}</div></a>
    <div class="qty"><button data-act="cdec" data-id="${i.id}" aria-label="Decrease">−</button><span>${i.qty}</span><button data-act="cinc" data-id="${i.id}" aria-label="Increase">+</button></div>
    <div class="inline"><span class="mono">${money(i.price * i.qty)}</span><button class="btn ghost sm" data-act="crm" data-id="${i.id}">Remove</button></div></div>`).join('')}</div>
    <form class="inline" data-form="coupon" style="margin:22px 0"><input name="code" placeholder="Coupon code (try WELCOME10)" style="max-width:280px" aria-label="Coupon code"><button class="btn ghost sm">Apply</button><span class="msg" style="margin:0"></span></form>
    <div style="max-width:420px;margin-left:auto">${summary(t)}</div><p class="dim mono">Free delivery over ${money(10000)}. Pay cash on delivery.</p>
    <a class="btn" href="#/checkout">Checkout</a>`);
}

const payBlock = () => `<label>Payment method</label>${(CONFIG.pay || [{ id: 'cod', label: 'Cash on Delivery' }]).map((m, i) => `<label class="payopt"><input type="radio" name="payment" value="${m.id}" ${i ? '' : 'checked'}><span><b>${esc(m.label)}</b>${m.info ? `<br><span class="dim">${esc(m.info)}</span>` : ''}</span></label>`).join('')}
  <label class="payopt dim"><input type="radio" disabled><span><b>Credit / debit card</b><br>Coming soon</span></label>
  <div id="payref" hidden><label for="rf">Transaction ID / reference</label><input id="rf" name="ref" placeholder="e.g. TID 123456789"><p class="dim mono" style="font-size:12px">Send the total first, then enter the transaction ID. We confirm payment before shipping.</p></div>`;

function checkout() {
  if (!cart.length) return go('#/cart');
  if (!user) { sessionStorage.setItem('next', '#/checkout'); return go('#/login'); }
  const t = totals(), total = t.total;
  view(`<h1 class="page-title">Checkout</h1><div class="cols"><form class="form" data-form="order">
    <label for="n">Full name</label><input id="n" name="name" required value="${esc(user.name)}">
    <label for="p">Phone</label><input id="p" name="phone" required inputmode="tel" placeholder="03xx xxxxxxx">
    <div class="row"><div><label for="c">City</label><input id="c" name="city" required></div><div></div></div>
    <label for="a">Delivery address</label><textarea id="a" name="address" rows="3" required></textarea>
    ${payBlock()}
    <div class="msg"></div><button class="btn">Place order · ${money(total)}</button></form>
    <div class="panel">${cart.map((i) => `<div class="inline" style="justify-content:space-between"><span>${esc(i.name)} × ${i.qty}</span><span class="mono">${money(i.price * i.qty)}</span></div>`).join('')}
    ${summary(t)}</div></div>`);
}

function authPage(mode = 'login') {
  const reg = mode === 'register';
  view(`<h1 class="page-title">${reg ? 'Register' : 'Log in'}</h1><form class="form" data-form="${mode}">
    ${reg ? '<label for="nm">Name</label><input id="nm" name="name" required autocomplete="name">' : ''}
    <label for="em">Email</label><input id="em" name="email" type="email" required autocomplete="email">
    <label for="pw">Password</label><input id="pw" name="password" type="password" required minlength="6" autocomplete="${reg ? 'new-password' : 'current-password'}">
    <div class="msg"></div><button class="btn">${reg ? 'Create account' : 'Log in'}</button>
    <p class="dim">${reg ? 'Already have an account? <a class="acc" href="#/login">Log in</a>' : 'New here? <a class="acc" href="#/register">Create an account</a>'}</p></form>`);
}

async function account() {
  if (!user) return go('#/login');
  const orders = await api('/orders');
  view(`<h1 class="page-title">Account</h1><div class="inline" style="justify-content:space-between;margin-bottom:30px"><div><b>${esc(user.name)}</b><div class="mono dim">${esc(user.email)}</div></div>
    <div class="inline">${user.role === 'admin' ? '<a class="btn ghost sm" href="#/admin">Admin panel</a>' : ''}<button class="btn ghost sm" data-act="logout">Log out</button></div></div>
    <div class="kicker"><span>/ order history</span></div>
    ${orders.map((o) => `<div class="order"><header><b>Order #${o.id}</b><span class="status ${o.status}">${o.status}</span><span class="mono dim">${fmtDate(o.created_at)}</span><span class="mono">${money(o.total)}</span></header>
      ${o.items.map((i) => `<div class="dim">${esc(i.name)} × ${i.qty}</div>`).join('')}<div class="mono dim" style="margin-top:8px">${esc(o.address)}, ${esc(o.city)} · ${esc(o.payment)}${o.paid ? ' · PAID' : ''}</div></div>`).join('') || '<p class="dim mono">No orders yet.</p>'}`);
}

async function events() {
  const list = await api('/events'), today = new Date().toISOString().slice(0, 10);
  const up = list.filter((e) => e.date >= today).reverse(), past = list.filter((e) => e.date < today);
  view(`<h1 class="page-title">Events</h1>
    <div class="kicker"><span>/ coming soon</span></div><div class="list">${up.map(eventRow).join('') || '<p class="dim mono">Nothing scheduled yet.</p>'}</div>
    ${past.length ? `<div class="kicker"><span>/ past</span></div><div class="list">${past.map(eventRow).join('')}</div>` : ''}`);
}

function about() {
  view(`<h1 class="page-title">About</h1><div class="cols"><div><p style="font-size:22px;max-width:36ch">${esc(CONFIG.name)} is an independent online store. We make it simple to browse, order and receive quality products wherever you are.</p></div>
    <div class="dim"><p>Create an account, add items to your cart and check out with cash on delivery. Track every order from your account page.</p>
    <p>Questions about an order? Reach out and quote your order number.</p><a class="btn ghost" href="#/shop">Start shopping</a></div></div>`);
}

// ---------- admin ----------
async function adminPage(tab = 'dashboard') {
  if (!user || user.role !== 'admin') return go('#/login');
  const tabs = ['dashboard', 'products', 'categories', 'orders', 'users'];
  const head = `<h1 class="page-title">Admin</h1><div class="tabs">${tabs.map((t) => `<a class="pill ${t === tab ? 'on' : ''}" href="#/admin/${t}">${t}</a>`).join('')}</div>`;
  if (tab === 'dashboard') {
    const s = await api('/admin/stats');
    return view(head + `<div class="stats">${[['Sales', money(s.sales)], ['Orders', s.orders], ['Pending', s.pending], ['Customers', s.users], ['Products', s.products]].map(([k, v]) => `<div class="stat"><span class="mono dim">${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="cols"><div class="panel"><h3>Top products</h3><table class="tbl"><tr><th>Product</th><th>Sold</th><th>Revenue</th></tr>${s.top.map((t) => `<tr><td>${esc(t.name)}</td><td>${t.qty}</td><td>${money(t.revenue)}</td></tr>`).join('') || '<tr><td class="dim">No sales yet</td></tr>'}</table></div>
      <div class="panel"><h3>Low stock</h3><table class="tbl"><tr><th>Product</th><th>Stock</th></tr>${s.lowStock.map((t) => `<tr><td>${esc(t.name)}</td><td class="${t.stock ? '' : 'acc'}">${t.stock}</td></tr>`).join('') || '<tr><td class="dim">All good</td></tr>'}</table></div></div>`);
  }
  if (tab === 'products') {
    const [ps, cats] = await Promise.all([api('/products'), api('/categories')]);
    return view(head + `<div class="panel"><h3 id="pfTitle">Add product</h3><form data-form="product" class="form" style="max-width:none">
      <input type="hidden" name="id"><div class="row"><div><label>Name</label><input name="name" required></div><div><label>Category</label><select name="category_id"><option value="">None</option>${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div></div>
      <div class="row"><div><label>Price (${CONFIG.currency})</label><input name="price" type="number" min="0" required></div><div><label>Stock</label><input name="stock" type="number" min="0" required></div></div>
      <label>Image URL (optional)</label><input name="image" placeholder="https://… or upload below">
      <label for="imgfile">Upload picture (AI image, photo)</label><input type="file" id="imgfile" accept="image/*"><label>Description</label><textarea name="description" rows="3"></textarea>
      <div class="msg"></div><div class="inline"><button class="btn">Save product</button><button type="reset" class="btn ghost" data-act="pform-reset">Clear</button></div></form></div>
      <div class="scroll"><table class="tbl"><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr>${ps.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.category || '—')}</td><td>${money(p.price)}</td><td>${p.stock}</td>
      <td class="inline"><button class="btn ghost sm" data-act="pedit" data-id="${p.id}">Edit</button><button class="btn ghost sm danger" data-act="pdel" data-id="${p.id}">Delete</button></td></tr>`).join('')}</table></div>`);
  }
  if (tab === 'categories') {
    const cats = await api('/categories');
    return view(head + `<form data-form="category" class="inline" style="margin-bottom:20px"><input name="name" placeholder="New category" required style="max-width:260px"><button class="btn">Add</button><span class="msg"></span></form>
      <table class="tbl">${cats.map((c) => `<tr><td>${esc(c.name)}</td><td><button class="btn ghost sm danger" data-act="cdel" data-id="${c.id}">Delete</button></td></tr>`).join('')}</table>`);
  }
  if (tab === 'orders') {
    const os = await api('/admin/orders');
    return view(head + `<div class="scroll"><table class="tbl"><tr><th>#</th><th>Customer</th><th>Items</th><th>Total</th><th>Date</th><th>Status</th></tr>${os.map((o) => `<tr><td>${o.id}</td>
      <td>${esc(o.name)}<div class="dim">${esc(o.email)}<br>${esc(o.phone)}<br>${esc(o.address)}, ${esc(o.city)}</div></td><td>${o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join('<br>')}</td><td>${money(o.total)}<div class="dim">${esc(o.payment)}${o.payment_ref ? '<br>Ref: ' + esc(o.payment_ref) : ''}</div><button class="btn ghost sm" style="margin-top:6px" data-act="opaid" data-id="${o.id}" data-paid="${o.paid ? 0 : 1}">${o.paid ? 'Paid ✓' : 'Mark paid'}</button></td><td>${fmtDate(o.created_at)}</td>
      <td>${o.status === 'cancelled' ? '<span class="status cancelled">cancelled</span>' : `<select data-act="ostatus" data-id="${o.id}">${['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>`}</td></tr>`).join('') || '<tr><td class="dim">No orders yet</td></tr>'}</table></div>`);
  }
  if (tab === 'users') {
    const us = await api('/admin/users');
    return view(head + `<div class="scroll"><table class="tbl"><tr><th>Name</th><th>Email</th><th>Role</th><th>Orders</th><th>Joined</th><th></th></tr>${us.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td><td>${u.orders}</td><td>${fmtDate(u.created_at)}</td>
      <td class="inline">${u.id === user.id ? '<span class="dim">you</span>' : `<button class="btn ghost sm" data-act="urole" data-id="${u.id}" data-role="${u.role === 'admin' ? 'customer' : 'admin'}">Make ${u.role === 'admin' ? 'customer' : 'admin'}</button><button class="btn ghost sm danger" data-act="udel" data-id="${u.id}">Delete</button>`}</td></tr>`).join('')}</table></div>`);
  }
}

// ---------- router ----------
async function route() {
  $('#menu').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false');
  const [path, qs] = (location.hash || '#/').slice(2).split('?');
  const [page, arg] = path.split('/'), params = new URLSearchParams(qs || '');
  try {
    if (page === '') await home();
    else if (page === 'shop') await shop(params);
    else if (page === 'product') await product(arg);
    else if (page === 'cart') cartPage();
    else if (page === 'checkout') checkout();
    else if (page === 'login') user ? go('#/account') : authPage('login');
    else if (page === 'register') authPage('register');
    else if (page === 'account') await account();
    else if (page === 'events') await events();
    else if (page === 'wishlist') await wishlist();
    else if (page === 'about') about();
    else if (page === 'admin') await adminPage(arg);
    else view('<h1 class="page-title">404</h1><a class="btn" href="#/">Home</a>');
  } catch (e) { view(`<h1 class="page-title">Oops</h1><p class="mono dim">${esc(e.message)}</p><a class="btn" href="#/">Home</a>`); }
}

// ---------- events ----------
function setUser(u) {
  const guest = !user && u ? sload('cart') : []; // items added before logging in
  user = u; cart = sload('cart'); wish = sload('wish'); coupon = null;
  for (const g of guest) { const ex = cart.find((i) => i.id === g.id); if (ex) ex.qty = Math.min(ex.stock, ex.qty + g.qty); else cart.push(g); }
  if (guest.length) localStorage.removeItem('cart:guest');
  saveCart();
  $('#menuAccount').textContent = $('#accLink').textContent = u ? 'Account' : 'Log in'; $('#menuAdmin').hidden = !(u && u.role === 'admin');
}
const refresh = () => route();
const changeQty = (id, d) => { const i = cart.find((x) => x.id === id); if (!i) return; i.qty = Math.max(1, Math.min(i.stock, i.qty + d)); saveCart(); cartPage(); };

document.addEventListener('click', async (e) => {
  if (e.target.closest('#menuBtn')) { const m = $('#menu'); m.hidden = !m.hidden; $('#menuBtn').setAttribute('aria-expanded', String(!m.hidden)); return; }
  if (e.target.closest('#menu a') || e.target.closest('#brand')) { $('#menu').hidden = true; if (location.hash === e.target.closest('a').getAttribute('href')) route(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, id = Number(b.dataset.id);
  try {
    if (act === 'inc') { const q = $('#qv'); q.textContent = Math.min(Number(b.dataset.max), Number(q.textContent) + 1); }
    else if (act === 'dec') { const q = $('#qv'); q.textContent = Math.max(1, Number(q.textContent) - 1); }
    else if (act === 'add') {
      const p = window.__product, qty = Number($('#qv').textContent), ex = cart.find((i) => i.id === p.id);
      if (ex) ex.qty = Math.min(p.stock, ex.qty + qty); else cart.push({ id: p.id, name: p.name, price: p.price, image: p.image, stock: p.stock, qty });
      saveCart(); toast('Added to cart');
    }
    else if (act === 'opaid') { await api(`/admin/orders/${id}/paid`, 'PUT', { paid: Number(b.dataset.paid) }); refresh(); }
    else if (act === 'wish') {
      wish = wish.includes(id) ? wish.filter((x) => x !== id) : [...wish, id]; localStorage.setItem(skey('wish'), JSON.stringify(wish));
      b.classList.toggle('on'); toast(wish.includes(id) ? 'Saved to wishlist' : 'Removed from wishlist'); if (location.hash === '#/wishlist') wishlist();
    }
    else if (act === 'pform-reset') { const f = $('[data-form=product]'); f.elements.id.value = ''; $('#pfTitle').textContent = 'Add product'; }
    else if (act === 'cinc') changeQty(id, 1);
    else if (act === 'cdec') changeQty(id, -1);
    else if (act === 'crm') { cart = cart.filter((i) => i.id !== id); saveCart(); cartPage(); }
    else if (act === 'logout') { await api('/logout', 'POST'); setUser(null); toast('Logged out'); go('#/'); }
    else if (act === 'pedit') {
      const p = await api('/products/' + id), f = $('[data-form=product]');
      for (const k of ['name', 'price', 'stock', 'image', 'description']) f.elements[k].value = p[k] ?? '';
      f.elements.id.value = p.id; f.elements.category_id.value = p.category_id ?? ''; $('#pfTitle').textContent = 'Edit product'; f.scrollIntoView({ behavior: 'smooth' });
    }
    else if (act === 'pdel' && confirm('Delete this product?')) { await api('/admin/products/' + id, 'DELETE'); refresh(); }
    else if (act === 'cdel' && confirm('Delete this category?')) { await api('/admin/categories/' + id, 'DELETE'); refresh(); }
    else if (act === 'udel' && confirm('Delete this user?')) { await api('/admin/users/' + id, 'DELETE'); refresh(); }
    else if (act === 'urole') { await api(`/admin/users/${id}/role`, 'PUT', { role: b.dataset.role }); refresh(); }
  } catch (err) { toast(err.message); }
});

document.addEventListener('change', async (e) => {
  if (e.target.name === 'payment') { $('#payref').hidden = e.target.value === 'cod'; $('#rf').required = e.target.value !== 'cod'; return; }
  if (e.target.id === 'imgfile' && e.target.files[0]) {
    try { toast('Uploading…'); const r = await api('/admin/upload', 'POST', { data: await readImage(e.target.files[0]) }); $('[data-form=product]').elements.image.value = r.url; toast('Image uploaded. Now save the product'); }
    catch (err) { toast(err.message); }
    return;
  }
  if (e.target.dataset.act === 'ostatus') {
    try { await api(`/admin/orders/${e.target.dataset.id}/status`, 'PUT', { status: e.target.value }); toast('Order updated'); if (e.target.value === 'cancelled') refresh(); }
    catch (err) { toast(err.message); refresh(); }
  }
});

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form, d = Object.fromEntries(new FormData(f)), msg = $('.msg', f), btn = $('button:not([type=reset])', f);
  if (msg) msg.textContent = ''; if (btn) btn.disabled = true;
  try {
    if (kind === 'login' || kind === 'register') {
      const r = await api('/' + kind, 'POST', d); setUser(r.user); toast(kind === 'login' ? 'Welcome back' : 'Account created');
      const next = sessionStorage.getItem('next'); sessionStorage.removeItem('next'); go(next || '#/account');
    } else if (kind === 'order') {
      const r = await api('/orders', 'POST', { ...d, coupon: coupon && coupon.code, items: cart.map((i) => ({ id: i.id, qty: i.qty })) });
      cart = []; coupon = null; saveCart();
      view(`<h1 class="page-title">Thank you</h1><p style="font-size:22px">Order <b class="acc">#${r.id}</b> is confirmed.</p><p class="dim">${d.payment === 'cod' || !d.payment ? 'Pay cash when it arrives.' : 'We will verify your payment and confirm shortly.'} Track the status from your account.</p><a class="btn" href="#/account">View orders</a>`);
    } else if (kind === 'review') { await api(`/products/${f.dataset.id}/reviews`, 'POST', d); toast('Review saved'); product(f.dataset.id); }
    else if (kind === 'product') { const id = d.id; await api(id ? '/admin/products/' + id : '/admin/products', id ? 'PUT' : 'POST', d); toast('Product saved'); refresh(); }
    else if (kind === 'coupon') { coupon = await api('/coupon/' + encodeURIComponent(d.code)); toast(`${coupon.percent}% off applied`); cartPage(); }
    else if (kind === 'category') { await api('/admin/categories', 'POST', d); refresh(); }
  } catch (err) { if (msg) msg.textContent = err.message; else toast(err.message); }
  if (btn) btn.disabled = false;
});

window.addEventListener('hashchange', route);
(async function init() {
  localStorage.removeItem('cart'); localStorage.removeItem('wish'); // old shared keys from earlier versions
  try { CONFIG = await api('/config'); } catch {}
  document.title = CONFIG.name; $('#brand').textContent = CONFIG.name; $('#footBrand').textContent = CONFIG.name;
  try { setUser((await api('/me')).user); } catch { setUser(null); }
  saveCart(); route();
})();
})();
