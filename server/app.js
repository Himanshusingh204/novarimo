import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { loadUser } from './auth.js';
import { all, get, UPLOAD_DIR } from './db.js';
import { PUBLIC_URL } from './mail.js';
import { settleSession, stripe } from './orders.js';
import { account, auth } from './routes/account.js';
import admin from './routes/admin.js';
import store from './routes/store.js';
import { fail } from './validate.js';

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DIST = path.resolve('dist');

export function createApp({ dev = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Set only behind a proxy: otherwise visitors could forge their IP and dodge the rate limits.
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
  app.use(
    helmet({
      contentSecurityPolicy: dev
        ? false
        : { directives: { 'img-src': ["'self'", 'data:', 'blob:', 'https:'], 'upgrade-insecure-requests': null } },
    }),
  );

  app.get('/api/health', (_req, res) => res.json({ ok: Boolean(get('SELECT 1 ok')) }));

  // Needs the raw body for signature checks, so it sits before the JSON parser.
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) fail(503, 'Stripe is not configured');
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
    } catch {
      fail(400, 'Bad signature');
    }
    if (event.type.startsWith('checkout.session.')) settleSession(event.data.object);
    res.json({ received: true });
  });

  const limit = (max, minutes) =>
    rateLimit({
      windowMs: minutes * 60_000,
      limit: max,
      standardHeaders: true,
      legacyHeaders: false,
      skip: () => process.env.NODE_ENV === 'test',
      message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
    });
  app.use(['/api/auth/login', '/api/auth/register', '/api/auth/forgot', '/api/auth/reset', '/api/account/password'], limit(20, 15));
  app.use(['/api/track', '/api/contact', '/api/newsletter', '/api/stock-alerts'], limit(20, 15));
  app.post('/api/orders', limit(30, 60));

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin) {
      let host;
      try {
        ({ host } = new URL(req.headers.origin));
      } catch {
        host = null;
      }
      if (host !== req.headers.host) fail(403, 'Cross-site request blocked');
    }
    next();
  });
  app.use('/api', express.json({ limit: '200kb' }), (req, _res, next) => {
    if (!req.body || typeof req.body !== 'object') req.body = {};
    next();
  }, loadUser);
  app.use('/api/auth', auth);
  app.use('/api/account', account);
  app.use('/api/admin', admin);
  app.use('/api', store);
  app.use('/api', () => fail(404, 'Not found'));

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1y', immutable: true, fallthrough: false }));

  app.get('/robots.txt', (_req, res) =>
    res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /checkout\nSitemap: ${PUBLIC_URL}/sitemap.xml\n`),
  );
  app.get('/sitemap.xml', (_req, res) => {
    const paths = [
      '/', '/shop', '/collections', '/gifts', '/lookbook', '/journal', '/about', '/contact', '/help', '/size-guide', '/care',
      ...all('SELECT slug FROM categories').map((c) => `/shop?category=${c.slug}`),
      ...all('SELECT slug FROM products WHERE active = 1').map((p) => `/product/${p.slug}`),
      ...all('SELECT slug FROM posts WHERE published = 1').map((p) => `/journal/${p.slug}`),
    ];
    const urls = paths.map((p) => `<url><loc>${escapeHtml(PUBLIC_URL + p)}</loc></url>`).join('');
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  });

  if (!dev && existsSync(DIST)) {
    const html = readFileSync(path.join(DIST, 'index.html'), 'utf8');
    app.use('/assets', express.static(path.join(DIST, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
    // Browsers must always see the newest service worker.
    app.get('/sw.js', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(DIST, 'sw.js')));
    app.use(express.static(DIST, { maxAge: '1h', index: false }));
    app.use((req, res) => {
      if (!['GET', 'HEAD'].includes(req.method)) fail(404, 'Not found');
      res.set('Cache-Control', 'no-cache');
      const [, kind, slug] = /^\/(product|journal)\/([a-z0-9-]+)\/?$/.exec(req.path) ?? [];
      const p = slug && (kind === 'product'
        ? get("SELECT name, description, images ->> '$[0]' image FROM products WHERE slug = ? AND active = 1", slug)
        : get('SELECT title name, excerpt description, image FROM posts WHERE slug = ? AND published = 1', slug));
      if (!p) return res.status(slug ? 404 : 200).type('html').send(html);
      const image = p.image || '/images/site/hero.jpg';
      const tags = `<title>${escapeHtml(p.name)} | AURA</title>
    <meta name="description" content="${escapeHtml(p.description.slice(0, 155))}" />
    <meta property="og:title" content="${escapeHtml(p.name)}" />
    <meta property="og:image" content="${escapeHtml(new URL(image, PUBLIC_URL).href)}" />`;
      // Function replacement, so "$" in product text is not read as a pattern.
      res.type('html').send(html.replace(/<title>[\s\S]*?<!--\/meta-->/, () => tags));
    });
  }

  // eslint-disable-next-line no-unused-vars -- Express needs all four arguments
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500 && !(err.status && err.message)) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong on our side. Please try again.' : err.message });
  });
  return app;
}
