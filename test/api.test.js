import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const dir = mkdtempSync(path.join(tmpdir(), 'aura-test-'));
Object.assign(process.env, {
  DATA_DIR: dir, NODE_ENV: 'test', ADMIN_EMAIL: 'owner@aura.test', ADMIN_PASSWORD: 'owner-pass-1',
  STRIPE_SECRET_KEY: 'sk_test_unused', STRIPE_WEBHOOK_SECRET: 'whsec_test',
});
const { createApp } = await import('../server/app.js');
const { db, get, run } = await import('../server/db.js');
const { seedCatalogue } = await import('../server/seed.js');
const { stripe } = await import('../server/orders.js');

let base;
let server;
before(async () => {
  await seedCatalogue();
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => {
  server.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'Content-Type': 'application/json', cookie, ...headers },
      body: body === undefined ? undefined : typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, body: type.includes('json') ? await res.json() : await res.text() };
  };
}
async function signIn(email, password) {
  const c = client();
  assert.equal((await c('POST', '/api/auth/login', { email, password })).status, 200);
  return c;
}
const owner = () => signIn('owner@aura.test', 'owner-pass-1');
let count = 0;
async function newUser(role = 'customer') {
  const email = `user${++count}@aura.test`;
  const c = client();
  assert.equal((await c('POST', '/api/auth/register', { name: 'Test User', email, password: 'long-enough-1' })).status, 201);
  if (role !== 'customer') run('UPDATE users SET role = ? WHERE email = ?', role, email);
  return Object.assign(c, { email });
}
const address = { name: 'A B', phone: '555', line1: '1 St', city: 'X', region: 'Y', postcode: '1', country: 'Z' };
const variant = (sku) => get('SELECT v.*, p.price_cents, p.slug FROM variants v JOIN products p ON p.id = v.product_id WHERE sku = ?', sku);
const checkout = (sku, qty = 1, extra = {}) => ({
  email: 'guest@aura.test', address, items: [{ variant_id: variant(sku).id, qty }], shipping_method: 'standard', payment_method: 'cod', ...extra,
});

test('catalogue filters, sorts, searches and survives odd input', async () => {
  const c = client();
  const watches = (await c('GET', '/api/products?category=watches&sort=price_asc')).body;
  assert.equal(watches.total, 13);
  assert.ok(watches.items.every((p, i, a) => p.category_slug === 'watches' && (!i || a[i - 1].price_cents <= p.price_cents)));
  assert.equal((await c('GET', '/api/products?q=halo')).body.items[0].slug, 'halo-ring');
  assert.equal((await c('GET', '/api/products?q=%25%25')).body.total, 0);
  const range = (await c('GET', '/api/products?min=200&max=300')).body.items;
  assert.ok(range.length && range.every((p) => p.price_cents >= 20000 && p.price_cents <= 30000));
  assert.equal((await c('GET', '/api/products?sort=constructor&page=-4&category[]=x&q[a]=1')).status, 200);
  assert.equal((await c('GET', '/api/products/nope')).status, 404);
});

test('prices come from the server, with coupon, shipping and tax applied in order', async () => {
  const c = client();
  const id = variant('AU-026-1').id; // $145 wallet
  const q = (await c('POST', '/api/quote', { items: [{ variant_id: id, qty: 1, price_cents: 1 }], coupon: 'welcome10' })).body;
  assert.deepEqual([q.subtotal_cents, q.discount_cents, q.shipping_cents, q.total_cents], [14500, 1450, 1500, 14550]);
  const bad = (await c('POST', '/api/quote', { items: [{ variant_id: id, qty: 1 }], coupon: 'NOPE' })).body;
  assert.equal(bad.total_cents, 16000);
  assert.match(bad.coupon_error, /not valid/);
  assert.equal((await c('POST', '/api/quote', { items: [{ variant_id: id, qty: -1 }] })).status, 400);
  assert.equal((await c('POST', '/api/quote', { items: [] })).status, 400);
});

test('guest order reserves stock, is private, and cancelling restores stock and coupon', async () => {
  const c = client();
  const before = variant('AU-027-1').stock;
  const placed = await c('POST', '/api/orders', checkout('AU-027-1', 2, { coupon: 'WELCOME10' }));
  assert.equal(placed.status, 201);
  const { number, token } = placed.body;
  assert.equal(variant('AU-027-1').stock, before - 2);
  assert.equal(get("SELECT uses FROM coupons WHERE code = 'WELCOME10'").uses, 1);
  assert.equal((await c('GET', `/api/orders/${number}`)).status, 404);
  assert.equal((await c('GET', `/api/orders/${number}?key=${'0'.repeat(48)}`)).status, 404);
  const seen = await c('GET', `/api/orders/${number}?key=${token}`);
  assert.equal(seen.body.status, 'processing');
  assert.ok(!('stripe_session' in seen.body) && !('actor' in seen.body.events[0]));
  assert.equal((await c('POST', '/api/track', { number, email: 'wrong@aura.test' })).status, 404);
  assert.equal((await c('POST', '/api/track', { number, email: 'GUEST@aura.test' })).body.token, token);
  assert.equal((await c('POST', `/api/orders/${number}/cancel?key=${token}`)).body.status, 'cancelled');
  assert.equal(variant('AU-027-1').stock, before);
  assert.equal(get("SELECT uses FROM coupons WHERE code = 'WELCOME10'").uses, 0);
  assert.equal((await c('POST', `/api/orders/${number}/cancel?key=${token}`)).status, 409);
  assert.equal(variant('AU-027-1').stock, before);
});

test('the last item can only be sold once', async () => {
  run("UPDATE variants SET stock = 1 WHERE sku = 'AU-028-1'");
  const results = await Promise.all([1, 2, 3].map(() => client()('POST', '/api/orders', checkout('AU-028-1'))));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  assert.equal(variant('AU-028-1').stock, 0);
});

test('roles: customers are kept out, staff run orders, only admins refund or manage people', async () => {
  const guest = client();
  const customer = await newUser();
  const staff = await newUser('staff');
  const admin = await owner();
  assert.equal((await guest('GET', '/api/admin/dashboard')).status, 401);
  assert.equal((await customer('GET', '/api/admin/dashboard')).status, 403);
  assert.equal((await staff('GET', '/api/admin/dashboard')).status, 200);
  for (const [m, u] of [['GET', '/users'], ['GET', '/coupons'], ['PUT', '/settings'], ['GET', '/export/orders.csv'], ['PATCH', '/users/1']]) {
    assert.equal((await staff(m, `/api/admin${u}`, m === 'GET' ? undefined : {})).status, 403, `${m} ${u}`);
  }
  const { number } = (await customer('POST', '/api/orders', checkout('AU-001-1'))).body;
  const path = `/api/admin/orders/${number}/status`;
  assert.equal((await staff('POST', path, { status: 'delivered' })).status, 409);
  assert.equal((await staff('POST', path, { status: 'shipped', tracking: 'TRK1' })).body.tracking, 'TRK1');
  assert.equal((await staff('POST', path, { status: 'delivered' })).body.payment_status, 'paid');
  assert.equal((await customer('POST', `/api/orders/${number}/return`, { reason: 'Too big' })).body.status, 'return_requested');
  assert.equal((await staff('POST', path, { status: 'refunded' })).status, 403);
  assert.equal((await admin('POST', path, { status: 'refunded' })).body.payment_status, 'refunded');
  const me = get("SELECT id FROM users WHERE email = 'owner@aura.test'").id;
  assert.equal((await admin('PATCH', `/api/admin/users/${me}`, { role: 'customer', active: true })).status, 400);
});

test('reviews need a delivered order and approval', async () => {
  const customer = await newUser();
  const staff = await newUser('staff');
  const product_id = variant('AU-002-1').product_id;
  const review = { product_id, rating: 5, title: 'Great', body: 'Really good' };
  assert.equal((await customer('POST', '/api/account/reviews', review)).status, 403);
  const { number } = (await customer('POST', '/api/orders', checkout('AU-002-1'))).body;
  run("UPDATE orders SET status = 'delivered' WHERE number = ?", number);
  assert.equal((await customer('POST', '/api/account/reviews', review)).status, 201);
  assert.equal((await customer('POST', '/api/account/reviews', review)).status, 409);
  const view = async () => (await customer('GET', '/api/products/midnight-field')).body.reviews.length;
  assert.equal(await view(), 0);
  const [r] = (await staff('GET', '/api/admin/reviews')).body.items;
  await staff('PATCH', `/api/admin/reviews/${r.id}`, { status: 'approved' });
  assert.equal(await view(), 1);
});

test('accounts: disabled users lose access, password reset works once', async () => {
  const user = await newUser();
  const admin = await owner();
  const { id } = get('SELECT id FROM users WHERE email = ?', user.email);
  const { sha256 } = await import('../server/auth.js');
  run('INSERT INTO password_resets VALUES (?, ?, ?)', sha256('tok'), id, Date.now() + 1000_000);
  const anon = client();
  assert.equal((await anon('POST', '/api/auth/reset', { token: 'tok', password: 'brand-new-1' })).status, 200);
  assert.equal((await anon('POST', '/api/auth/reset', { token: 'tok', password: 'brand-new-2' })).status, 400);
  assert.equal((await user('GET', '/api/account/orders')).status, 401);
  const again = await signIn(user.email, 'brand-new-1');
  await admin('PATCH', `/api/admin/users/${id}`, { role: 'customer', active: false });
  assert.equal((await again('GET', '/api/account/orders')).status, 401);
  assert.equal((await anon('POST', '/api/auth/login', { email: user.email, password: 'brand-new-1' })).status, 403);
});

test('product editing validates, keeps variants, and checks upload contents', async () => {
  const staff = await newUser('staff');
  const { id } = get("SELECT id FROM products WHERE slug = 'city-backpack'");
  const p = (await staff('GET', `/api/admin/products/${id}`)).body;
  const saved = await staff('PUT', `/api/admin/products/${id}`, { ...p, variants: [{ ...p.variants[0], stock: 44 }, { name: 'Large', sku: 'BP-L', stock: 1 }] });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(get('SELECT stock FROM variants WHERE id = ?', p.variants[0].id).stock, 44);
  assert.equal((await staff('PUT', `/api/admin/products/${id}`, { ...p, images: ['javascript:alert(1)'] })).status, 400);
  assert.equal((await staff('PUT', `/api/admin/products/${id}`, { ...p, variants: [{ name: 'X', sku: 'AU-001-1', stock: 1 }] })).status, 409);
  const upload = (bytes) => staff('POST', '/api/admin/uploads', bytes, { 'Content-Type': 'image/png' });
  assert.equal((await upload(Buffer.from('<svg onload=alert(1)>'))).status, 400);
  const png = Buffer.from('89504e470d0a1a0a00', 'hex');
  const { url } = (await upload(png)).body;
  assert.equal((await fetch(base + url)).headers.get('content-type'), 'image/png');
});

test('stripe webhook: signature required, pays once, expiry restocks', async () => {
  const c = client();
  const make = async (sku, session) => {
    const { number } = (await c('POST', '/api/orders', checkout(sku))).body;
    run("UPDATE orders SET status = 'pending_payment', payment_method = 'stripe', stripe_session = ? WHERE number = ?", session, number);
    return () => get('SELECT * FROM orders WHERE number = ?', number);
  };
  const send = (type, object, secret = 'whsec_test') => {
    const payload = JSON.stringify({ id: 'evt', object: 'event', type, data: { object } });
    return c('POST', '/api/stripe/webhook', payload, { 'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload, secret }) });
  };
  const paid = await make('AU-003-1', 'cs_1');
  const event = { id: 'cs_1', payment_status: 'paid', status: 'complete', payment_intent: 'pi_1' };
  assert.equal((await send('checkout.session.completed', event, 'wrong')).status, 400);
  assert.equal(paid().payment_status, 'unpaid');
  assert.equal((await send('checkout.session.completed', event)).status, 200);
  await send('checkout.session.completed', event);
  assert.deepEqual([paid().status, paid().payment_status, paid().stripe_payment], ['processing', 'paid', 'pi_1']);
  const stock = variant('AU-004-1').stock;
  const lapsed = await make('AU-004-1', 'cs_2');
  await send('checkout.session.expired', { id: 'cs_2', payment_status: 'unpaid', status: 'expired' });
  assert.equal(lapsed().status, 'cancelled');
  assert.equal(variant('AU-004-1').stock, stock);
});

test('cross-site writes are blocked and malformed JSON is a 400', async () => {
  const c = client();
  assert.equal((await c('POST', '/api/newsletter', { email: 'a@b.co' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await c('POST', '/api/newsletter', '{bad')).status, 400);
  assert.equal((await c('POST', '/api/newsletter', { email: 'a@b.co' }, { origin: base })).status, 200);
});

test('journal hides drafts, inventory edits stock, people pages are for admins', async () => {
  const guest = client();
  const staff = await newUser('staff');
  const draft = { title: 'Draft story', excerpt: 'Short', body: 'Text', image: '', published: false };
  const { id } = (await staff('POST', '/api/admin/posts', draft)).body;
  assert.equal((await guest('GET', '/api/journal/draft-story')).status, 404);
  assert.equal((await staff('PUT', `/api/admin/posts/${id}`, { ...draft, published: true })).status, 200);
  assert.equal((await guest('GET', '/api/journal/draft-story')).body.body, 'Text');
  assert.equal((await guest('GET', '/api/admin/inventory')).status, 401);
  const wallet = variant('AU-026-1').id;
  assert.equal((await staff('PATCH', `/api/admin/inventory/${wallet}`, { stock: -1 })).status, 400);
  assert.equal((await staff('PATCH', `/api/admin/inventory/${wallet}`, { stock: 7 })).status, 200);
  assert.equal(variant('AU-026-1').stock, 7);
  assert.equal((await staff('GET', '/api/admin/users/1')).status, 403);
  const person = (await (await owner())('GET', '/api/admin/users/1')).body;
  assert.ok(person.email && !('password' in person));
});
