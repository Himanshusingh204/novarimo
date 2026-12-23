// Drives the production build in Chrome on throwaway demo data: visits every page at two widths,
// runs a full purchase, and refreshes the README screenshots. Run "npm run build" first.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!chrome) throw new Error('Chrome not found. Set CHROME_PATH.');

const dir = mkdtempSync(path.join(tmpdir(), 'aura-browser-'));
const env = { ...process.env, DATA_DIR: dir, PORT: '4179', NODE_ENV: 'development', PUBLIC_URL: 'http://localhost:4179', SMTP_URL: '', STRIPE_SECRET_KEY: '' };
const base = env.PUBLIC_URL;
execFileSync(process.execPath, ['server/seed.js', '--demo'], { env, stdio: 'ignore' });
const server = spawn(process.execPath, ['server/index.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
let browser;
const problems = [];

async function session(email) {
  const context = await browser.createBrowserContext();
  const open = async (url, width = 1440, height = 900) => {
    const page = await context.newPage();
    await page.setViewport({ width, height });
    page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`${page.url()}: ${m.text()}`));
    await page.goto(base + url, { waitUntil: 'networkidle0', timeout: 30_000 });
    return page;
  };
  if (email) {
    const page = await open('/');
    const status = await page.evaluate(
      (body) => fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).then((r) => r.status),
      JSON.stringify({ email, password: 'demo1234' }),
    );
    assert.equal(status, 200, `sign in as ${email}`);
    await page.close();
  }
  return open;
}

async function visit(open, urls) {
  for (const url of urls) {
    const page = await open(url);
    for (const width of [1440, 390]) {
      await page.setViewport({ width, height: 900 });
      const r = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        h1: document.querySelectorAll('h1').length,
        unnamed: [...document.querySelectorAll('button, a')].filter((e) => !e.innerText.trim() && !e.getAttribute('aria-label') && !e.closest('[aria-hidden]') && e.getAttribute('aria-hidden') !== 'true').length,
        broken: [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth).length,
      }));
      if (r.overflow > 0) problems.push(`${url} at ${width}px overflows by ${r.overflow}px`);
      if (r.h1 !== 1) problems.push(`${url} has ${r.h1} h1 elements`);
      if (r.unnamed) problems.push(`${url} has ${r.unnamed} unnamed controls`);
      if (r.broken) problems.push(`${url} has ${r.broken} broken images`);
    }
    await page.close();
  }
}

const shot = (page, name, options) => page.screenshot({ path: `docs/screenshots/${name}.jpg`, type: 'jpeg', quality: 80, ...options });
const click = (page, selector) => page.locator(selector).click();

async function purchase() {
  const buyer = await session('customer@aura.test');
  const page = await buyer('/product/chronograph-elite');
  await shot(page, 'product');
  await click(page, '.product-actions .btn');
  await page.waitForSelector('.drawer[open] .bag-lines li');
  await new Promise((r) => setTimeout(r, 600));
  await shot(page, 'bag');
  await click(page, '.drawer .btn.wide');
  await page.waitForSelector('#checkout');
  const fields = { name: 'Mira Kapoor', phone: '+1 555 0142', line1: '18 Sample Street', city: 'Portland', region: 'Oregon', postcode: '97205', country: 'United States' };
  for (const [name, value] of Object.entries(fields)) await page.locator(`#checkout [name=${name}]`).fill(value);
  await page.locator('.summary input').fill('WELCOME10');
  await click(page, '.summary .btn.ghost');
  await page.waitForFunction(() => document.querySelector('.summary .totals')?.innerText.includes('WELCOME10'));
  await shot(page, 'checkout');
  await click(page, '.summary .btn.wide');
  await page.waitForSelector('.tracker');
  assert.match(page.url(), /\/order\/AU\d{8}/);
  assert.match(await page.$eval('.totals .grand', (e) => e.innerText), /2,249\.10/);
  assert.equal(await page.$('.cart-badge'), null, 'bag is emptied');
  await shot(page, 'order');
  const number = /AU\d{8}/.exec(page.url())[0];

  const staff = await session('staff@aura.test');
  const desk = await staff(`/admin/orders/${number}`);
  for (const label of ['Shipped', 'Delivered']) {
    await click(desk, 'form .btn');
    await desk.waitForFunction((s) => document.querySelector('.admin-head .status')?.textContent === s, {}, label);
  }
  assert.ok(!(await desk.$('select[name=status] option[value=refunded]')), 'staff are not offered a refund');
  await desk.goto(`${base}/admin/settings`, { waitUntil: 'networkidle0' });
  assert.equal(new URL(desk.url()).pathname, '/', 'staff are turned away from settings');

  const admin = await session('demo-admin@aura.test');
  const boss = await admin(`/admin/orders/${number}`);
  await boss.select('select[name=status]', 'refunded');
  await click(boss, 'form .btn');
  await boss.waitForFunction(() => document.querySelector('.admin-head .status')?.textContent === 'Refunded');

  const editor = await admin('/admin/products/1');
  await editor.locator('[name=price]').fill('2599');
  await click(editor, '.admin-head .btn:last-child');
  await editor.waitForSelector('.toast');
  const live = await buyer('/product/chronograph-elite');
  assert.match(await live.$eval('.product-price', (e) => e.innerText), /2,599/);
}

try {
  browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: process.env.CI ? ['--no-sandbox'] : [] });
  for (let i = 0; ; i++) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) break;
    if (i > 50) throw new Error('Server did not start');
    await new Promise((r) => setTimeout(r, 200));
  }
  const [guest, customer, admin] = await Promise.all([session(), session('customer@aura.test'), session('demo-admin@aura.test')]);
  // Screenshots come first so the purchase below does not change what they show.
  const shots = [[guest, '/', 'home'], [guest, '/shop?category=watches', 'shop'], [admin, '/admin', 'dashboard'], [admin, '/admin/orders', 'admin-orders'], [admin, '/admin/products/1', 'admin-product']];
  for (const [open, url, name] of shots) {
    const page = await open(url);
    await shot(page, name);
    await page.close();
  }
  const phone = await guest('/', 390, 844);
  await shot(phone, 'mobile');
  await phone.close();
  await Promise.all([
    purchase(),
    visit(guest, ['/', '/shop', '/shop?category=jewellery&sort=price_desc', '/shop?q=zzzz', '/product/halo-ring', '/bag', '/checkout']),
    visit(guest, ['/login', '/register', '/forgot', '/reset?token=x', '/track', '/compare', '/about', '/contact', '/help', '/privacy', '/terms', '/nope']),
    visit(customer, ['/account', '/account/addresses', '/account/profile', '/wishlist']),
    visit(admin, ['/admin', '/admin/orders', '/admin/products', '/admin/products/1', '/admin/products/new', '/admin/categories']),
    visit(admin, ['/admin/reviews', '/admin/messages', '/admin/customers', '/admin/coupons', '/admin/settings']),
  ]);
  assert.deepEqual(problems, []);
  console.log('Browser check passed.');
} finally {
  await browser?.close();
  server.kill();
  await new Promise((r) => server.once('exit', r));
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
