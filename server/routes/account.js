import { Router } from 'express';
import { checkPassword, endSession, hashPassword, newToken, requireUser, sha256, startSession } from '../auth.js';
import { all, get, run, tx } from '../db.js';
import { PUBLIC_URL, sendMail } from '../mail.js';
import * as v from '../validate.js';
import { CARD, FROM, card } from './store.js';

const { fail } = v;
export const auth = Router();
export const account = Router();

auth.get('/me', (req, res) => res.json({ user: req.user ?? null }));

auth.post('/register', async (req, res) => {
  const name = v.text(req.body.name, 'Name', { max: 100 });
  const email = v.email(req.body.email);
  const hash = await hashPassword(v.password(req.body.password));
  if (get('SELECT 1 FROM users WHERE email = ?', email)) fail(409, 'An account with this email already exists');
  const { lastInsertRowid } = run('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', name, email, hash);
  startSession(req, res, lastInsertRowid);
  res.status(201).json({ user: { id: lastInsertRowid, name, email, role: 'customer' } });
});

const dummyHash = hashPassword(newToken());
auth.post('/login', async (req, res) => {
  const u = get('SELECT * FROM users WHERE email = ?', v.email(req.body.email));
  const given = typeof req.body.password === 'string' ? req.body.password.slice(0, 200) : '';
  // Always hash, so response time does not reveal whether the account exists.
  const ok = await checkPassword(given, u?.password ?? (await dummyHash));
  if (!u || !ok) fail(401, 'Email or password is incorrect');
  if (!u.active) fail(403, 'This account has been disabled');
  startSession(req, res, u.id);
  res.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role } });
});

auth.post('/logout', (req, res) => {
  endSession(req, res);
  res.json({ ok: true });
});

auth.post('/forgot', (req, res) => {
  const email = v.email(req.body.email);
  const u = get('SELECT id FROM users WHERE email = ? AND active = 1', email);
  if (u) {
    const token = newToken();
    run('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?', u.id, Date.now());
    run('INSERT INTO password_resets VALUES (?, ?, ?)', sha256(token), u.id, Date.now() + 3600_000);
    sendMail(email, 'Reset your AURA password', `This link works for one hour:\n${PUBLIC_URL}/reset?token=${token}`);
  }
  res.json({ ok: true });
});

auth.post('/reset', async (req, res) => {
  const hash = await hashPassword(v.password(req.body.password));
  const tokenHash = sha256(v.text(req.body.token, 'Reset link'));
  tx(() => {
    const r = get('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?', tokenHash, Date.now());
    if (!r) fail(400, 'This reset link is invalid or has expired');
    run('UPDATE users SET password = ? WHERE id = ?', hash, r.user_id);
    run('DELETE FROM password_resets WHERE user_id = ?', r.user_id);
    run('DELETE FROM sessions WHERE user_id = ?', r.user_id);
  });
  res.json({ ok: true });
});

account.use(requireUser);

account.patch('/profile', (req, res) => {
  run('UPDATE users SET name = ? WHERE id = ?', v.text(req.body.name, 'Name', { max: 100 }), req.user.id);
  res.json({ user: get('SELECT id, name, email, role FROM users WHERE id = ?', req.user.id) });
});
account.post('/password', async (req, res) => {
  const { password } = get('SELECT password FROM users WHERE id = ?', req.user.id);
  if (!(await checkPassword(String(req.body.current ?? '').slice(0, 200), password))) fail(400, 'Current password is incorrect');
  run('UPDATE users SET password = ? WHERE id = ?', await hashPassword(v.password(req.body.password)), req.user.id);
  run('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', req.user.id, req.sessionHash);
  res.json({ ok: true });
});

account.get('/orders', (req, res) => {
  res.json(
    all(
      `SELECT o.number, o.status, o.total_cents, o.currency, o.created_at,
        (SELECT SUM(qty) FROM order_items WHERE order_id = o.id) item_count,
        (SELECT image FROM order_items WHERE order_id = o.id LIMIT 1) image
       FROM orders o WHERE o.user_id = ? ORDER BY o.id DESC`,
      req.user.id,
    ),
  );
});

account.get('/addresses', (req, res) => {
  const rows = all('SELECT id, address FROM addresses WHERE user_id = ? ORDER BY id DESC', req.user.id);
  res.json(rows.map((r) => ({ id: r.id, ...JSON.parse(r.address) })));
});
account.post('/addresses', (req, res) => {
  const { n } = get('SELECT COUNT(*) n FROM addresses WHERE user_id = ?', req.user.id);
  if (n >= 20) fail(400, 'You can save up to 20 addresses');
  run('INSERT INTO addresses (user_id, address) VALUES (?, ?)', req.user.id, JSON.stringify(v.address(req.body)));
  res.status(201).json({ ok: true });
});
account.delete('/addresses/:id', (req, res) => {
  run('DELETE FROM addresses WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

account.get('/wishlist', (req, res) => {
  const sql = `SELECT ${CARD} ${FROM} JOIN wishlist w ON w.product_id = p.id WHERE w.user_id = ? AND p.active = 1 ORDER BY w.rowid DESC`;
  res.json(all(sql, req.user.id).map(card));
});
account.put('/wishlist/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!get('SELECT 1 FROM products WHERE id = ?', id)) fail(404, 'This piece could not be found');
  run('INSERT OR IGNORE INTO wishlist VALUES (?, ?)', req.user.id, id);
  res.json({ ok: true });
});
account.delete('/wishlist/:id', (req, res) => {
  run('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', req.user.id, Number(req.params.id));
  res.json({ ok: true });
});

account.post('/reviews', (req, res) => {
  const productId = v.int(req.body.product_id, 'Product', { min: 1 });
  const bought = get(
    `SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.user_id = ? AND i.product_id = ? AND o.status IN ('delivered', 'return_requested', 'refunded')`,
    req.user.id, productId,
  );
  if (!bought) fail(403, 'You can review a piece once your order has been delivered');
  if (get('SELECT 1 FROM reviews WHERE user_id = ? AND product_id = ?', req.user.id, productId)) {
    fail(409, 'You have already reviewed this piece');
  }
  run(
    'INSERT INTO reviews (product_id, user_id, rating, title, body) VALUES (?, ?, ?, ?, ?)',
    productId, req.user.id, v.int(req.body.rating, 'Rating', { min: 1, max: 5 }),
    v.text(req.body.title, 'Title', { max: 100 }), v.text(req.body.body, 'Review', { max: 2000 }),
  );
  res.status(201).json({ ok: true });
});
