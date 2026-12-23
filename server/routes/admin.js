import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';
import { requireRole } from '../auth.js';
import { all, get, getSettings, run, tx, UPLOAD_DIR } from '../db.js';
import { changeStatus, nextStatuses, notifyRestock, presentOrder, syncPayment } from '../orders.js';
import * as v from '../validate.js';

const { fail } = v;
const router = Router();
const admin = requireRole('admin');
router.use(requireRole('staff', 'admin'));

const PAGE = 25;
function paged(req, select, from, where, args, order) {
  const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { total } = get(`SELECT COUNT(*) total FROM ${from} ${clause}`, ...args);
  const items = all(`SELECT ${select} FROM ${from} ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`, ...args, PAGE, (page - 1) * PAGE);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) };
}
const search = (req) => (typeof req.query.q === 'string' ? `%${req.query.q.trim().replace(/[\\%_]/g, '\\$&')}%` : '%');

router.get('/dashboard', (_req, res) => {
  const live = "status NOT IN ('cancelled', 'refunded', 'pending_payment')";
  const period = (from, to) =>
    get(
      `SELECT COALESCE(SUM(total_cents), 0) revenue, COUNT(*) orders FROM orders
       WHERE ${live} AND created_at >= datetime('now', ?) AND created_at < datetime('now', ?)`,
      from, to,
    );
  const days = all(
    `WITH RECURSIVE d(day) AS (SELECT date('now', '-29 days') UNION ALL SELECT date(day, '+1 day') FROM d WHERE day < date('now'))
     SELECT d.day, COALESCE(SUM(o.total_cents), 0) revenue, COUNT(o.id) orders
     FROM d LEFT JOIN orders o ON date(o.created_at) = d.day AND o.${live} GROUP BY d.day ORDER BY d.day`,
  );
  res.json({
    current: period('-30 days', '+1 day'),
    previous: period('-60 days', '-30 days'),
    customers: get("SELECT COUNT(*) n FROM users WHERE role = 'customer'").n,
    days,
    to_ship: get("SELECT COUNT(*) n FROM orders WHERE status = 'processing'").n,
    returns: get("SELECT COUNT(*) n FROM orders WHERE status = 'return_requested'").n,
    pending_reviews: get("SELECT COUNT(*) n FROM reviews WHERE status = 'pending'").n,
    open_messages: get('SELECT COUNT(*) n FROM messages WHERE resolved = 0').n,
    top: all(
      `SELECT i.name, MAX(i.image) image, SUM(i.qty) sold, SUM(i.qty * i.price_cents) revenue
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE o.${live} AND o.created_at >= datetime('now', '-30 days') GROUP BY i.product_id, i.name ORDER BY revenue DESC LIMIT 5`,
    ),
    low_stock: all(
      `SELECT p.id, p.name, v.name variant, v.stock FROM variants v JOIN products p ON p.id = v.product_id
       WHERE p.active = 1 AND v.stock <= 3 ORDER BY v.stock, p.name LIMIT 8`,
    ),
  });
});

/* Products */
router.get('/products', (req, res) => {
  const q = search(req);
  const result = paged(
    req,
    `p.id, p.slug, p.name, p.price_cents, p.images, p.active, p.featured, c.name category,
     (SELECT COALESCE(SUM(stock), 0) FROM variants WHERE product_id = p.id) stock`,
    'products p JOIN categories c ON c.id = p.category_id',
    ["(p.name LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM variants WHERE product_id = p.id AND sku LIKE ? ESCAPE '\\'))"],
    [q, q],
    'p.id DESC',
  );
  result.items = result.items.map((p) => ({ ...p, images: JSON.parse(p.images) }));
  res.json(result);
});
router.get('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ?', Number(req.params.id));
  if (!p) fail(404, 'Product not found');
  res.json({
    ...p,
    images: JSON.parse(p.images),
    specs: JSON.parse(p.specs),
    variants: all('SELECT id, name, sku, stock FROM variants WHERE product_id = ? ORDER BY id', p.id),
  });
});

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function saveProduct(id, b) {
  const name = v.text(b.name, 'Name');
  const slug = slugify(v.text(b.slug, 'URL name', { required: false }) || name);
  if (!slug) fail(400, 'URL name needs letters or numbers');
  if (get('SELECT 1 FROM products WHERE slug = ? AND id != ?', slug, id ?? 0)) fail(409, 'Another product already uses that URL name');
  const category = v.int(b.category_id, 'Category', { min: 1 });
  if (!get('SELECT 1 FROM categories WHERE id = ?', category)) fail(400, 'Choose a category');
  const price = v.int(b.price_cents, 'Price', { min: 1 });
  const compare = b.compare_at_cents == null ? null : v.int(b.compare_at_cents, 'Compare-at price', { min: price + 1 });
  if (!Array.isArray(b.images) || b.images.length > 10) fail(400, 'Add up to 10 images');
  const images = b.images.map((i) => {
    const url = v.text(i, 'Image', { max: 500 });
    if (!/^(\/(images|uploads)\/|https:\/\/)/.test(url)) fail(400, 'Images must be uploads or https links');
    return url;
  });
  const specs = Object.fromEntries(
    Object.entries(b.specs ?? {}).slice(0, 30).map(([k, val]) => [v.text(k, 'Detail name', { max: 60 }), v.text(val, 'Detail value')]),
  );
  if (!Array.isArray(b.variants) || !b.variants.length || b.variants.length > 50) fail(400, 'Add at least one option');
  const fields = [
    slug, name, category, v.text(b.description, 'Description', { max: 5000 }), price, compare,
    JSON.stringify(images), JSON.stringify(specs), b.featured ? 1 : 0, b.active ? 1 : 0,
  ];
  return tx(() => {
    let productId = id;
    if (id) {
      run(
        `UPDATE products SET slug = ?, name = ?, category_id = ?, description = ?, price_cents = ?, compare_at_cents = ?,
         images = ?, specs = ?, featured = ?, active = ? WHERE id = ?`,
        ...fields, id,
      );
    } else {
      productId = run(
        `INSERT INTO products (slug, name, category_id, description, price_cents, compare_at_cents, images, specs, featured, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...fields,
      ).lastInsertRowid;
    }
    const keep = [];
    const existing = new Set(all('SELECT id FROM variants WHERE product_id = ?', productId).map((r) => r.id));
    for (const x of b.variants) {
      const row = [v.text(x.name, 'Option name', { max: 60 }), v.text(x.sku, 'SKU', { max: 60 }), v.int(x.stock, 'Stock', { max: 1_000_000 })];
      if (get('SELECT 1 FROM variants WHERE sku = ? AND id != ?', row[1], x.id ?? 0)) fail(409, `SKU ${row[1]} is already in use`);
      if (existing.has(x.id)) {
        run('UPDATE variants SET name = ?, sku = ?, stock = ? WHERE id = ?', ...row, x.id);
        keep.push(x.id);
      } else {
        keep.push(run('INSERT INTO variants (name, sku, stock, product_id) VALUES (?, ?, ?, ?)', ...row, productId).lastInsertRowid);
      }
    }
    for (const old of existing) if (!keep.includes(old)) run('DELETE FROM variants WHERE id = ?', old);
    return { id: productId, slug, variantIds: keep };
  });
}
router.post('/products', (req, res) => {
  const { id, slug } = saveProduct(null, req.body);
  res.status(201).json({ id, slug });
});
router.put('/products/:id', (req, res) => {
  const productId = Number(req.params.id);
  if (!get('SELECT 1 FROM products WHERE id = ?', productId)) fail(404, 'Product not found');
  const { id, slug, variantIds } = saveProduct(productId, req.body);
  notifyRestock(variantIds);
  res.json({ id, slug });
});

router.get('/inventory', (req, res) => {
  const q = search(req);
  const where = ["(p.name LIKE ? ESCAPE '\\' OR v.sku LIKE ? ESCAPE '\\')"];
  if (req.query.low === '1') where.push('v.stock <= 3');
  res.json(
    paged(
      req, 'v.id, v.name variant, v.sku, v.stock, p.id product_id, p.name, p.images',
      'variants v JOIN products p ON p.id = v.product_id', where, [q, q], 'p.name, v.id',
    ),
  );
});
router.patch('/inventory/:id', (req, res) => {
  const id = Number(req.params.id);
  const { changes } = run('UPDATE variants SET stock = ? WHERE id = ?', v.int(req.body.stock, 'Stock', { max: 1_000_000 }), id);
  if (!changes) fail(404, 'That option no longer exists');
  notifyRestock([id]);
  res.json({ ok: true });
});

// Trust the file's own bytes, never the name or declared type. SVG is refused because it can carry scripts.
function imageType(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}
router.post('/uploads', express.raw({ type: 'image/*', limit: '6mb' }), async (req, res) => {
  const type = Buffer.isBuffer(req.body) && imageType(req.body);
  if (!type) fail(400, 'Upload a JPG, PNG or WebP image');
  const file = `${randomUUID()}.${type}`;
  await writeFile(path.join(UPLOAD_DIR, file), req.body);
  res.status(201).json({ url: `/uploads/${file}` });
});

/* Categories */
function categoryFields(b, id = 0) {
  const name = v.text(b.name, 'Name', { max: 60 });
  const slug = slugify(name);
  if (!slug) fail(400, 'Name needs letters or numbers');
  if (get('SELECT 1 FROM categories WHERE slug = ? AND id != ?', slug, id)) fail(409, 'That category already exists');
  const image = v.text(b.image, 'Image', { required: false, max: 500 });
  if (image && !/^(\/(images|uploads)\/|https:\/\/)/.test(image)) fail(400, 'Images must be uploads or https links');
  return [name, slug, image];
}
router.post('/categories', (req, res) => {
  run('INSERT INTO categories (name, slug, image) VALUES (?, ?, ?)', ...categoryFields(req.body));
  res.status(201).json({ ok: true });
});
router.put('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  run('UPDATE categories SET name = ?, slug = ?, image = ? WHERE id = ?', ...categoryFields(req.body, id), id);
  res.json({ ok: true });
});
router.delete('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (get('SELECT 1 FROM products WHERE category_id = ?', id)) fail(409, 'Move its products to another category first');
  run('DELETE FROM categories WHERE id = ?', id);
  res.json({ ok: true });
});

/* Orders */
router.get('/orders', (req, res) => {
  const where = ["(o.number LIKE ? ESCAPE '\\' OR o.email LIKE ? ESCAPE '\\')"];
  const q = search(req);
  const args = [q, q];
  if (typeof req.query.status === 'string' && req.query.status) {
    where.push('o.status = ?');
    args.push(req.query.status);
  }
  res.json(
    paged(
      req,
      `o.number, o.email, o.status, o.payment_method, o.payment_status, o.total_cents, o.currency, o.created_at,
       (SELECT SUM(qty) FROM order_items WHERE order_id = o.id) item_count`,
      'orders o', where, args, 'o.id DESC',
    ),
  );
});
const findOrder = (number) => get('SELECT * FROM orders WHERE number = ?', number) ?? fail(404, 'Order not found');
const staffOrder = (o) => ({ ...presentOrder(o, { staff: true }), next: nextStatuses(o.status) });

router.get('/orders/:number', async (req, res) => res.json(staffOrder(await syncPayment(findOrder(req.params.number)))));
router.post('/orders/:number/status', async (req, res) => {
  const order = findOrder(req.params.number);
  const status = v.text(req.body.status, 'Status', { max: 30 });
  const returnsMoney = status === 'refunded' || (status === 'cancelled' && order.payment_status === 'paid');
  if (returnsMoney && req.user.role !== 'admin') fail(403, 'Only an admin can refund a paid order');
  const updated = await changeStatus(order, status, req.user.name, v.text(req.body.note, 'Note', { required: false, max: 500 }), {
    restock: req.body.restock !== false,
    tracking: v.text(req.body.tracking, 'Tracking', { required: false }) || undefined,
  });
  res.json(staffOrder(updated));
});

// A leading quote stops spreadsheets running customer text as a formula.
const csvCell = (value) => {
  const s = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};
function sendCsv(res, name, rows) {
  const head = Object.keys(rows[0] ?? { empty: '' });
  res.attachment(name).type('text/csv').send([head, ...rows.map(Object.values)].map((r) => r.map(csvCell).join(',')).join('\r\n'));
}
router.get('/export/orders.csv', admin, (_req, res) => {
  sendCsv(res, 'orders.csv', all(
    `SELECT number, created_at, email, status, payment_method, payment_status, currency, printf('%.2f', subtotal_cents / 100.0) subtotal,
     printf('%.2f', discount_cents / 100.0) discount, printf('%.2f', shipping_cents / 100.0) shipping,
     printf('%.2f', tax_cents / 100.0) tax, printf('%.2f', total_cents / 100.0) total FROM orders ORDER BY id DESC`,
  ));
});
router.get('/export/subscribers.csv', admin, (_req, res) => {
  sendCsv(res, 'subscribers.csv', all('SELECT email, created_at FROM subscribers ORDER BY created_at DESC'));
});

/* Reviews and messages */
router.get('/reviews', (req, res) => {
  const status = v.oneOf(req.query.status || 'pending', ['pending', 'approved', 'rejected'], 'Status');
  res.json(
    paged(
      req, 'r.*, p.name product, p.slug, u.name author',
      'reviews r JOIN products p ON p.id = r.product_id JOIN users u ON u.id = r.user_id', ['r.status = ?'], [status], 'r.id DESC',
    ),
  );
});
router.patch('/reviews/:id', (req, res) => {
  run('UPDATE reviews SET status = ? WHERE id = ?', v.oneOf(req.body.status, ['approved', 'rejected'], 'Status'), Number(req.params.id));
  res.json({ ok: true });
});
router.get('/messages', (req, res) => res.json(paged(req, '*', 'messages', [], [], 'resolved, id DESC')));
router.patch('/messages/:id', (req, res) => {
  run('UPDATE messages SET resolved = ? WHERE id = ?', req.body.resolved ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});

/* Journal */
function postFields(b, id = 0) {
  const title = v.text(b.title, 'Title', { max: 120 });
  const slug = slugify(title);
  if (!slug) fail(400, 'Title needs letters or numbers');
  if (get('SELECT 1 FROM posts WHERE slug = ? AND id != ?', slug, id)) fail(409, 'Another story already has that title');
  const image = v.text(b.image, 'Photo', { required: false, max: 500 });
  if (image && !/^(\/(images|uploads)\/|https:\/\/)/.test(image)) fail(400, 'Images must be uploads or https links');
  return [title, slug, v.text(b.excerpt, 'Summary', { max: 300 }), v.text(b.body, 'Story', { max: 20_000 }), image, b.published ? 1 : 0];
}
router.get('/posts', (req, res) => {
  const q = search(req);
  res.json(paged(req, 'id, slug, title, image, published, created_at', 'posts', ["title LIKE ? ESCAPE '\\'"], [q], 'id DESC'));
});
router.get('/posts/:id', (req, res) => res.json(get('SELECT * FROM posts WHERE id = ?', Number(req.params.id)) ?? fail(404, 'Story not found')));
router.post('/posts', (req, res) => {
  const { lastInsertRowid: id } = run('INSERT INTO posts (title, slug, excerpt, body, image, published) VALUES (?, ?, ?, ?, ?, ?)', ...postFields(req.body));
  res.status(201).json({ id });
});
router.put('/posts/:id', (req, res) => {
  const id = Number(req.params.id);
  run('UPDATE posts SET title = ?, slug = ?, excerpt = ?, body = ?, image = ?, published = ? WHERE id = ?', ...postFields(req.body, id), id);
  res.json({ id });
});

/* Admin only */
router.get('/users', admin, (req, res) => {
  const q = search(req);
  res.json(
    paged(
      req,
      `u.id, u.name, u.email, u.role, u.active, u.created_at, (SELECT COUNT(*) FROM orders WHERE user_id = u.id) orders,
       (SELECT COALESCE(SUM(total_cents), 0) FROM orders WHERE user_id = u.id AND status NOT IN ('cancelled','refunded','pending_payment')) spent`,
      'users u', ["(u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')"], [q, q], 'u.id DESC',
    ),
  );
});
router.get('/users/:id', admin, (req, res) => {
  const id = Number(req.params.id);
  const user = get('SELECT id, name, email, role, active, created_at FROM users WHERE id = ?', id) ?? fail(404, 'Person not found');
  res.json({
    ...user,
    orders: all('SELECT number, status, total_cents, currency, created_at FROM orders WHERE user_id = ? ORDER BY id DESC', id),
    addresses: all('SELECT id, address FROM addresses WHERE user_id = ?', id).map((a) => ({ id: a.id, ...JSON.parse(a.address) })),
    reviews: all('SELECT r.id, r.rating, r.title, r.status, p.name product FROM reviews r JOIN products p ON p.id = r.product_id WHERE r.user_id = ?', id),
  });
});
router.patch('/users/:id', admin, (req, res) => {
  const id = Number(req.params.id);
  // Also guarantees that at least one admin always remains.
  if (id === req.user.id) fail(400, 'You cannot change your own access');
  const role = v.oneOf(req.body.role, ['customer', 'staff', 'admin'], 'Role');
  const active = req.body.active ? 1 : 0;
  run('UPDATE users SET role = ?, active = ? WHERE id = ?', role, active, id);
  if (!active) run('DELETE FROM sessions WHERE user_id = ?', id);
  res.json({ ok: true });
});

router.get('/coupons', admin, (_req, res) => res.json(all('SELECT * FROM coupons ORDER BY id DESC')));
router.post('/coupons', admin, (req, res) => {
  const b = req.body;
  const code = v.text(b.code, 'Code', { max: 40 }).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(code)) fail(400, 'Use letters, numbers and hyphens in the code');
  if (get('SELECT 1 FROM coupons WHERE code = ?', code)) fail(409, 'That code already exists');
  const type = v.oneOf(b.type, ['percent', 'fixed'], 'Type');
  const expires = v.text(b.expires_on, 'Expiry', { required: false, max: 10 });
  if (expires && !/^\d{4}-\d{2}-\d{2}$/.test(expires)) fail(400, 'Expiry must be a date');
  run(
    'INSERT INTO coupons (code, type, value, min_cents, max_uses, expires_on) VALUES (?, ?, ?, ?, ?, ?)',
    code, type, v.int(b.value, 'Value', { min: 1, max: type === 'percent' ? 100 : 100_000_000 }), v.int(b.min_cents, 'Minimum spend'),
    b.max_uses == null ? null : v.int(b.max_uses, 'Usage limit', { min: 1 }), expires || null,
  );
  res.status(201).json({ ok: true });
});
router.patch('/coupons/:id', admin, (req, res) => {
  run('UPDATE coupons SET active = ? WHERE id = ?', req.body.active ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});

router.put('/settings', admin, (req, res) => {
  const b = req.body;
  if (typeof b.tax_percent !== 'number' || !(b.tax_percent >= 0 && b.tax_percent <= 100)) fail(400, 'Tax must be between 0 and 100');
  const next = {
    announcement: v.text(b.announcement, 'Announcement', { required: false }),
    currency: v.oneOf(b.currency, ['USD', 'EUR', 'GBP', 'INR'], 'Currency'),
    free_shipping_cents: v.int(b.free_shipping_cents, 'Free shipping threshold'),
    standard_cents: v.int(b.standard_cents, 'Standard shipping'),
    express_cents: v.int(b.express_cents, 'Express shipping'),
    tax_percent: b.tax_percent,
  };
  tx(() => {
    for (const [key, value] of Object.entries(next)) {
      run('INSERT INTO settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
    }
  });
  res.json(getSettings());
});

export default router;
