import { randomBytes, randomInt } from 'node:crypto';
import Stripe from 'stripe';
import { all, get, getSettings, run, tx } from './db.js';
import { PUBLIC_URL, sendMail } from './mail.js';
import { fail, int } from './validate.js';

export const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// Allowed next statuses for each status.
const FLOW = {
  pending_payment: ['cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['return_requested', 'refunded'],
  return_requested: ['refunded', 'delivered'],
  cancelled: [],
  refunded: [],
};
export const nextStatuses = (status) => FLOW[status];

const formatMoney = (cents, currency) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);

function checkCoupon(code, subtotal) {
  const c = get('SELECT * FROM coupons WHERE code = ? AND active = 1', code);
  if (!c) fail(400, 'That code is not valid');
  if (c.expires_on && c.expires_on < new Date().toISOString().slice(0, 10)) fail(400, 'That code has expired');
  if (c.max_uses !== null && c.uses >= c.max_uses) fail(400, 'That code has been fully redeemed');
  if (subtotal < c.min_cents) {
    fail(400, `That code needs a subtotal of ${formatMoney(c.min_cents, getSettings().currency)} or more`);
  }
  return c;
}

export function quote({ items, coupon, shipping_method = 'standard' }) {
  if (!Array.isArray(items) || !items.length || items.length > 50) fail(400, 'Your bag is empty');
  if (!['standard', 'express'].includes(shipping_method)) fail(400, 'Choose a shipping method');
  const quantities = new Map();
  for (const i of items) {
    const id = int(i?.variant_id, 'Item', { min: 1 });
    quantities.set(id, (quantities.get(id) || 0) + int(i.qty, 'Quantity', { min: 1, max: 10 }));
  }
  const lines = [...quantities].map(([id, qty]) => {
    const v = get(
      `SELECT v.id variant_id, v.name variant, v.stock, p.id product_id, p.slug, p.name, p.price_cents, p.images
       FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id = ? AND p.active = 1`,
      id,
    );
    if (!v) return { variant_id: id, qty, unavailable: true };
    const { images, ...line } = v;
    return { ...line, image: JSON.parse(images)[0] || '', qty, unavailable: v.stock < qty };
  });
  const s = getSettings();
  const subtotal = lines.reduce((sum, l) => sum + (l.price_cents || 0) * l.qty, 0);
  const c = coupon ? checkCoupon(coupon, subtotal) : null;
  const discount = !c ? 0 : c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : Math.min(c.value, subtotal);
  const net = subtotal - discount;
  const standard = net >= s.free_shipping_cents ? 0 : s.standard_cents;
  const shipping = shipping_method === 'express' ? s.express_cents : standard;
  const tax = Math.round((net * s.tax_percent) / 100);
  return {
    lines,
    subtotal_cents: subtotal,
    discount_cents: discount,
    shipping_cents: shipping,
    tax_cents: tax,
    total_cents: net + shipping + tax,
    coupon_code: c?.code ?? null,
    currency: s.currency,
    shipping_options: { standard, express: s.express_cents },
  };
}

const addEvent = (orderId, status, actor, note = '') =>
  run('INSERT INTO order_events (order_id, status, actor, note) VALUES (?, ?, ?, ?)', orderId, status, actor, note);

export async function placeOrder({ user, email, address, items, coupon, shipping_method, payment_method, gift_note }) {
  if (payment_method === 'stripe' && !stripe) fail(400, 'Card payments are not enabled on this store');
  const token = randomBytes(24).toString('hex');
  const order = tx(() => {
    const q = quote({ items, coupon, shipping_method });
    const gone = q.lines.find((l) => l.unavailable);
    if (gone) fail(409, `${gone.name || 'An item in your bag'} is no longer available in that quantity`);
    if (payment_method === 'stripe' && q.total_cents < 100) fail(400, 'This total is too small for card payment');
    let number;
    do number = `AU${randomInt(10_000_000, 99_999_999)}`;
    while (get('SELECT 1 FROM orders WHERE number = ?', number));
    const status = payment_method === 'stripe' ? 'pending_payment' : 'processing';
    const { lastInsertRowid: id } = run(
      `INSERT INTO orders (number, token, user_id, email, address, status, payment_method, currency, subtotal_cents,
        discount_cents, shipping_cents, tax_cents, total_cents, coupon_code, shipping_method, gift_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      number, token, user?.id ?? null, email, JSON.stringify(address), status, payment_method, q.currency,
      q.subtotal_cents, q.discount_cents, q.shipping_cents, q.tax_cents, q.total_cents, q.coupon_code,
      shipping_method, gift_note,
    );
    for (const l of q.lines) {
      run('UPDATE variants SET stock = stock - ? WHERE id = ?', l.qty, l.variant_id);
      run(
        `INSERT INTO order_items (order_id, product_id, variant_id, name, variant, image, price_cents, qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id, l.product_id, l.variant_id, l.name, l.variant, l.image, l.price_cents, l.qty,
      );
    }
    if (q.coupon_code) run('UPDATE coupons SET uses = uses + 1 WHERE code = ?', q.coupon_code);
    addEvent(id, status, 'customer');
    return get('SELECT * FROM orders WHERE id = ?', id);
  });

  if (payment_method !== 'stripe') {
    confirmByMail(order);
    return { order };
  }
  const link = `${PUBLIC_URL}/order/${order.number}?key=${token}`;
  try {
    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        customer_email: email,
        client_reference_id: order.number,
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: order.currency.toLowerCase(),
              unit_amount: order.total_cents,
              product_data: { name: `AURA order ${order.number}` },
            },
          },
        ],
        success_url: link,
        cancel_url: link,
      },
      { idempotencyKey: `checkout-${order.number}` },
    );
    run('UPDATE orders SET stripe_session = ? WHERE id = ?', session.id, order.id);
    return { order, redirect: session.url };
  } catch (err) {
    console.error('Stripe checkout failed:', err.message);
    applyStatus(order.id, 'cancelled', 'system', 'Card checkout could not be started');
    fail(502, 'Card checkout could not be started. You have not been charged.');
  }
}

function confirmByMail(order) {
  sendMail(
    order.email,
    `Order ${order.number} confirmed`,
    `Thank you for your order.\n\nTotal: ${formatMoney(order.total_cents, order.currency)}\nFollow it here: ${PUBLIC_URL}/order/${order.number}?key=${order.token}`,
  );
}

const PAID_NOTE = 'Payment received';

export function markPaid(session) {
  const order = tx(() => {
    const o = get('SELECT * FROM orders WHERE stripe_session = ?', session.id);
    if (!o || o.status !== 'pending_payment') return null;
    run(
      "UPDATE orders SET status = 'processing', payment_status = 'paid', stripe_payment = ? WHERE id = ?",
      typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null),
      o.id,
    );
    addEvent(o.id, 'processing', 'system', PAID_NOTE);
    return o;
  });
  if (order) confirmByMail(order);
}

// Covers missed webhooks: asks Stripe directly when a waiting order is viewed.
export async function syncPayment(order) {
  if (order.status !== 'pending_payment' || !stripe || !order.stripe_session) return order;
  try {
    const session = await stripe.checkout.sessions.retrieve(order.stripe_session);
    settleSession(session);
    if (session.status === 'open') return { ...order, pay_url: session.url };
  } catch (err) {
    console.error('Stripe sync failed:', err.message);
  }
  return get('SELECT * FROM orders WHERE id = ?', order.id);
}

export function settleSession(session) {
  if (session.payment_status === 'paid') return markPaid(session);
  if (session.status !== 'expired') return;
  const o = get('SELECT * FROM orders WHERE stripe_session = ?', session.id);
  if (o?.status === 'pending_payment') applyStatus(o.id, 'cancelled', 'system', 'Payment window expired');
}

function applyStatus(id, status, actor, note = '', { restock = true, tracking } = {}) {
  const restocked = [];
  const order = tx(() => {
    const o = get('SELECT * FROM orders WHERE id = ?', id);
    if (!FLOW[o.status].includes(status)) fail(409, `A ${o.status.replace('_', ' ')} order cannot become ${status.replace('_', ' ')}`);
    let payment = o.payment_status;
    if (status === 'delivered' && o.payment_method === 'cod' && payment === 'unpaid') payment = 'paid';
    if (['cancelled', 'refunded'].includes(status)) {
      if (payment === 'paid') payment = 'refunded';
      if (restock) {
        for (const i of all('SELECT variant_id, qty FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL', id)) {
          run('UPDATE variants SET stock = stock + ? WHERE id = ?', i.qty, i.variant_id);
          restocked.push(i.variant_id);
        }
      }
      if (status === 'cancelled' && o.coupon_code) run('UPDATE coupons SET uses = MAX(uses - 1, 0) WHERE code = ?', o.coupon_code);
    }
    run('UPDATE orders SET status = ?, payment_status = ?, tracking = ? WHERE id = ?', status, payment, tracking ?? o.tracking, id);
    addEvent(id, status, actor, note);
    return get('SELECT * FROM orders WHERE id = ?', id);
  });
  notifyRestock(restocked);
  return order;
}

// Moves money first where needed, then records the change.
export async function changeStatus(order, status, actor, note, options) {
  if (!FLOW[order.status].includes(status)) {
    fail(409, `A ${order.status.replace('_', ' ')} order cannot become ${status.replace('_', ' ')}`);
  }
  const card = order.payment_method === 'stripe';
  if (card && !stripe) fail(503, 'Stripe is not configured, so this card order cannot be changed');
  if (card && order.status === 'pending_payment' && order.stripe_session) {
    try {
      await stripe.checkout.sessions.expire(order.stripe_session);
    } catch {
      const fresh = await syncPayment(order);
      if (fresh.status === 'cancelled') return fresh;
      fail(409, 'This order has just been paid or is being paid. Refresh and try again.');
    }
  }
  if (card && ['cancelled', 'refunded'].includes(status) && order.payment_status === 'paid') {
    try {
      await stripe.refunds.create({ payment_intent: order.stripe_payment }, { idempotencyKey: `refund-${order.number}` });
    } catch (err) {
      console.error('Stripe refund failed:', err.message);
      if (err.code !== 'charge_already_refunded') fail(502, 'Stripe could not refund this payment. Nothing was changed.');
    }
  }
  const updated = applyStatus(order.id, status, actor, note, options);
  sendMail(
    updated.email,
    `Order ${updated.number}: ${status.replace('_', ' ')}`,
    `Your order is now ${status.replace('_', ' ')}.${updated.tracking ? `\nTracking: ${updated.tracking}` : ''}\n\n${PUBLIC_URL}/order/${updated.number}?key=${updated.token}`,
  );
  return updated;
}

export function notifyRestock(variantIds) {
  for (const id of variantIds) {
    const v = get(
      `SELECT p.name, p.slug, v.name variant FROM variants v JOIN products p ON p.id = v.product_id
       WHERE v.id = ? AND v.stock > 0 AND p.active = 1`,
      id,
    );
    if (!v) continue;
    for (const { email } of all('SELECT email FROM stock_alerts WHERE variant_id = ?', id)) {
      sendMail(email, `${v.name} is back in stock`, `${v.name} (${v.variant}) is available again:\n${PUBLIC_URL}/product/${v.slug}`);
    }
    run('DELETE FROM stock_alerts WHERE variant_id = ?', id);
  }
}

export function presentOrder(o, { staff = false } = {}) {
  // eslint-disable-next-line no-unused-vars -- Stripe ids stay on the server
  const { stripe_session, stripe_payment, ...rest } = o;
  return {
    ...rest,
    address: JSON.parse(o.address),
    items: all(
      `SELECT i.*, p.slug FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ?`,
      o.id,
    ),
    events: all(`SELECT status, note, ${staff ? 'actor,' : ''} created_at FROM order_events WHERE order_id = ? ORDER BY id`, o.id),
  };
}
