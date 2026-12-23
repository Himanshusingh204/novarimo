import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { all, get, getSettings, run } from '../db.js';
import { changeStatus, placeOrder, presentOrder, quote, stripe, syncPayment } from '../orders.js';
import * as v from '../validate.js';

const { fail } = v;
const router = Router();

const CARD = `p.id, p.slug, p.name, p.price_cents, p.compare_at_cents, p.images, p.specs, p.created_at, c.name category, c.slug category_slug,
  (SELECT COALESCE(SUM(stock), 0) FROM variants WHERE product_id = p.id) stock,
  (SELECT ROUND(AVG(rating), 1) FROM reviews WHERE product_id = p.id AND status = 'approved') rating,
  (SELECT COUNT(*) FROM reviews WHERE product_id = p.id AND status = 'approved') review_count`;
const FROM = 'FROM products p JOIN categories c ON c.id = p.category_id';
const card = (p) => ({ ...p, images: JSON.parse(p.images), specs: JSON.parse(p.specs) });

const SORTS = {
  featured: 'p.featured DESC, p.id',
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price_cents, p.id',
  price_desc: 'p.price_cents DESC, p.id',
  rating: 'rating DESC NULLS LAST, review_count DESC, p.id',
};
const PAGE_SIZE = 12;

router.get('/config', (_req, res) => {
  res.json({
    settings: getSettings(),
    card_payments: Boolean(stripe),
    categories: all(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.active = 1) count FROM categories c ORDER BY c.id`,
    ),
  });
});

const str = (value) => (typeof value === 'string' ? value.trim().slice(0, 200) : '');

router.get('/products', (req, res) => {
  const where = ['p.active = 1'];
  const args = [];
  const categories = str(req.query.category).split(',').filter(Boolean);
  if (categories.length) {
    where.push(`c.slug IN (${categories.map(() => '?').join(',')})`);
    args.push(...categories);
  }
  for (const word of str(req.query.q).split(/\s+/).filter(Boolean)) {
    const like = `%${word.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(`(p.name LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')`);
    args.push(like, like, like);
  }
  const ids = str(req.query.ids).split(',').map(Number).filter(Number.isInteger).slice(0, 12);
  if (req.query.ids !== undefined) {
    where.push(`p.id IN (${ids.map(() => '?').join(',')})`);
    args.push(...ids);
  }
  for (const [key, op] of [['min', '>='], ['max', '<=']]) {
    const n = Number(str(req.query[key]));
    if (str(req.query[key]) && Number.isFinite(n)) {
      where.push(`p.price_cents ${op} ?`);
      args.push(Math.round(n * 100));
    }
  }
  if (req.query.sale === '1') where.push('p.compare_at_cents > p.price_cents');
  if (req.query.stock === '1') where.push('EXISTS (SELECT 1 FROM variants WHERE product_id = p.id AND stock > 0)');
  const filter = `WHERE ${where.join(' AND ')}`;
  const { total } = get(`SELECT COUNT(*) total ${FROM} ${filter}`, ...args);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(req.query.page)) || 1));
  const sort = Object.hasOwn(SORTS, str(req.query.sort)) ? SORTS[req.query.sort] : SORTS.featured;
  const items = all(`SELECT ${CARD} ${FROM} ${filter} ORDER BY ${sort} LIMIT ? OFFSET ?`, ...args, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  res.json({ items: items.map(card), total, page, pages });
});

router.get('/products/:slug', (req, res) => {
  const p = get(`SELECT ${CARD}, p.description, p.category_id ${FROM} WHERE p.slug = ? AND p.active = 1`, req.params.slug);
  if (!p) fail(404, 'This piece could not be found');
  res.json({
    ...card(p),
    variants: all('SELECT id, name, sku, stock FROM variants WHERE product_id = ? ORDER BY id', p.id),
    reviews: all(
      `SELECT r.id, r.rating, r.title, r.body, r.created_at, u.name author FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.status = 'approved' ORDER BY r.id DESC LIMIT 50`,
      p.id,
    ),
    related: all(
      `SELECT ${CARD} ${FROM} WHERE p.category_id = ? AND p.id != ? AND p.active = 1 ORDER BY ABS(p.price_cents - ?) LIMIT 4`,
      p.category_id, p.id, p.price_cents,
    ).map(card),
  });
});

router.post('/quote', (req, res) => {
  try {
    res.json(quote(req.body));
  } catch (err) {
    // A bad code should not hide the totals.
    if (!req.body.coupon || err.status !== 400) throw err;
    res.json({ ...quote({ ...req.body, coupon: null }), coupon_error: err.message });
  }
});

router.post('/orders', async (req, res) => {
  const b = req.body;
  const { order, redirect } = await placeOrder({
    user: req.user,
    email: req.user?.email ?? v.email(b.email),
    address: v.address(b.address),
    items: b.items,
    coupon: v.text(b.coupon, 'Code', { required: false, max: 40 }) || null,
    shipping_method: v.oneOf(b.shipping_method, ['standard', 'express'], 'Shipping method'),
    payment_method: v.oneOf(b.payment_method, ['cod', 'stripe'], 'Payment method'),
    gift_note: v.text(b.gift_note, 'Gift note', { required: false, max: 300 }),
  });
  if (req.user && b.save_address === true) {
    const json = JSON.stringify(v.address(b.address));
    if (!get('SELECT 1 FROM addresses WHERE user_id = ? AND address = ?', req.user.id, json)) {
      run('INSERT INTO addresses (user_id, address) VALUES (?, ?)', req.user.id, json);
    }
  }
  res.status(201).json({ number: order.number, token: order.token, redirect });
});

// The buyer proves ownership with their session or the secret key from the order link.
function ownOrder(req) {
  const o = get('SELECT * FROM orders WHERE number = ?', req.params.number);
  const key = Buffer.from(str(req.query.key));
  const keyOk = o && key.length === o.token.length && timingSafeEqual(key, Buffer.from(o.token));
  if (!o || !(keyOk || (req.user && o.user_id === req.user.id))) fail(404, 'We could not find that order');
  return o;
}
router.get('/orders/:number', async (req, res) => {
  res.json(presentOrder(await syncPayment(ownOrder(req))));
});
router.post('/orders/:number/cancel', async (req, res) => {
  res.json(presentOrder(await changeStatus(ownOrder(req), 'cancelled', 'customer', 'Cancelled by customer')));
});
router.post('/orders/:number/return', async (req, res) => {
  const o = ownOrder(req);
  const reason = v.text(req.body.reason, 'Reason', { max: 500 });
  res.json(presentOrder(await changeStatus(o, 'return_requested', 'customer', reason)));
});
router.post('/track', (req, res) => {
  const o = get(
    'SELECT number, token FROM orders WHERE number = ? AND email = ?',
    v.text(req.body.number, 'Order number', { max: 20 }).toUpperCase(),
    v.email(req.body.email),
  );
  if (!o) fail(404, 'No order matches that number and email');
  res.json(o);
});

const POST = 'slug, title, excerpt, image, created_at';
router.get('/journal', (_req, res) => res.json(all(`SELECT ${POST} FROM posts WHERE published = 1 ORDER BY id DESC`)));
router.get('/journal/:slug', (req, res) => {
  const post = get(`SELECT ${POST}, body FROM posts WHERE slug = ? AND published = 1`, req.params.slug);
  if (!post) fail(404, 'This story could not be found');
  res.json({ ...post, more: all(`SELECT ${POST} FROM posts WHERE published = 1 AND slug != ? ORDER BY id DESC LIMIT 2`, post.slug) });
});

router.post('/newsletter', (req, res) => {
  run('INSERT OR IGNORE INTO subscribers (email) VALUES (?)', v.email(req.body.email));
  res.json({ ok: true });
});
router.post('/stock-alerts', (req, res) => {
  const id = v.int(req.body.variant_id, 'Option', { min: 1 });
  if (!get('SELECT 1 FROM variants WHERE id = ?', id)) fail(404, 'That option no longer exists');
  run('INSERT OR IGNORE INTO stock_alerts VALUES (?, ?)', id, v.email(req.body.email));
  res.json({ ok: true });
});
router.post('/contact', (req, res) => {
  const b = req.body;
  run(
    'INSERT INTO messages (name, email, subject, body) VALUES (?, ?, ?, ?)',
    v.text(b.name, 'Name'), v.email(b.email), v.text(b.subject, 'Subject'), v.text(b.body, 'Message', { max: 4000 }),
  );
  res.status(201).json({ ok: true });
});

export { CARD, FROM, card };
export default router;
