import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { hashPassword } from './auth.js';
import { categories, posts, products } from './catalogue.js';
import { all, db, get, run, tx } from './db.js';

// First run only: never touches a database that already has products or an admin.
export async function seedCatalogue() {
  if (!get('SELECT 1 FROM products')) {
    tx(() => {
      for (const [slug, name] of categories) {
        run('INSERT INTO categories (slug, name, image) VALUES (?, ?, ?)', slug, name, `/images/site/${slug}.jpg`);
      }
      products.forEach(([slug, category, name, price, compare, featured, options, description, specs], n) => {
        const { id: categoryId } = get('SELECT id FROM categories WHERE slug = ?', category);
        const images = [1, 2].map((i) => `/images/products/${slug}-${i}.jpg`);
        const { lastInsertRowid: id } = run(
          `INSERT INTO products (slug, name, category_id, description, price_cents, compare_at_cents, images, specs, featured)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          slug, name, categoryId, description, price * 100, compare && compare * 100, JSON.stringify(images), JSON.stringify(specs), featured,
        );
        options.forEach((option, i) => {
          run('INSERT INTO variants (product_id, name, sku, stock) VALUES (?, ?, ?, ?)', id, option, `AU-${String(n + 1).padStart(3, '0')}-${i + 1}`, 12);
        });
      });
      run("INSERT INTO coupons (code, type, value, min_cents) VALUES ('WELCOME10', 'percent', 10, 10000)");
    });
    console.log(`Seeded ${products.length} products.`);
  }
  if (!get('SELECT 1 FROM posts')) {
    for (const [slug, title, image, excerpt, body] of posts) {
      run('INSERT INTO posts (slug, title, image, excerpt, body) VALUES (?, ?, ?, ?, ?)', slug, title, image, excerpt, body);
    }
  }
  if (!get("SELECT 1 FROM users WHERE role = 'admin'")) {
    const email = (process.env.ADMIN_EMAIL || 'admin@aura.test').toLowerCase();
    const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url');
    run(
      `INSERT INTO users (name, email, password, role) VALUES ('Store Owner', ?, ?, 'admin')
       ON CONFLICT (email) DO UPDATE SET role = 'admin', active = 1, password = excluded.password`,
      email, await hashPassword(password),
    );
    console.log(`Admin account: ${email}${process.env.ADMIN_PASSWORD ? '' : `  password: ${password}  (shown once, change it after signing in)`}`);
  }
}

// Sample people, orders and reviews for trying out the dashboard. Clearly fake, so refused in production.
async function seedDemo() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data is not allowed in production');
  if (get("SELECT 1 FROM users WHERE email = 'customer@aura.test'")) return console.log('Demo data is already loaded.');
  const hash = await hashPassword('demo1234');
  const people = [
    ['Demo Admin', 'demo-admin@aura.test', 'admin'], ['Demo Staff', 'staff@aura.test', 'staff'], ['Mira Kapoor', 'customer@aura.test', 'customer'],
    ['Tomas Lindqvist', 'tomas@aura.test', 'customer'], ['Adaeze Obi', 'adaeze@aura.test', 'customer'], ['Jonah Whitlock', 'jonah@aura.test', 'customer'],
    ['Yuki Hartmann', 'yuki@aura.test', 'customer'],
  ];
  const opinions = [
    [5, 'Better in person', 'The photos do not show how well it catches the light. Very happy with it.'],
    [4, 'Lovely, runs slightly large', 'Beautiful finish and quick delivery. I would go one size down next time.'],
    [5, 'Worn it every day since', 'Comfortable from the first day and it goes with everything I own.'],
    [5, 'A gift that landed', 'Bought for my partner, who has not taken it off. The gift note was a nice touch.'],
    [4, 'Solid quality', 'Well made and nicely packaged. Shipping took a day longer than expected.'],
  ];
  let state = 7;
  const random = (n) => (state = (state * 48271) % 2147483647) % n;
  tx(() => {
    const ids = people.map(([name, email, role]) =>
      run('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', name, email, hash, role).lastInsertRowid);
    const catalogue = all('SELECT p.*, v.id variant_id, v.name variant FROM products p JOIN variants v ON v.product_id = p.id');
    for (let n = 0; n < 64; n++) {
      const who = 2 + random(5);
      const daysAgo = 59 - Math.floor((n * 59) / 63);
      const status = daysAgo > 6 ? (random(12) === 0 ? 'cancelled' : 'delivered') : daysAgo > 2 ? 'shipped' : 'processing';
      const p = catalogue[random(catalogue.length)];
      const qty = p.price_cents < 50000 ? 1 + random(2) : 1;
      const subtotal = p.price_cents * qty;
      const shipping = subtotal >= 25000 ? 0 : 1500;
      const address = { name: people[who][0], phone: '+1 555 0142', line1: '18 Sample Street', line2: '', city: 'Portland', region: 'Oregon', postcode: '97205', country: 'United States' };
      const when = `-${daysAgo} days`;
      const { lastInsertRowid: id } = run(
        `INSERT INTO orders (number, token, user_id, email, address, status, payment_method, payment_status, currency, subtotal_cents,
          discount_cents, shipping_cents, tax_cents, total_cents, shipping_method, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'cod', ?, 'USD', ?, 0, ?, 0, ?, 'standard', datetime('now', ?))`,
        `AU${10000000 + n * 137}`, randomBytes(24).toString('hex'), ids[who], people[who][1], JSON.stringify(address), status,
        status === 'delivered' ? 'paid' : 'unpaid', subtotal, shipping, subtotal + shipping, when,
      );
      run(
        'INSERT INTO order_items (order_id, product_id, variant_id, name, variant, image, price_cents, qty) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, p.id, p.variant_id, p.name, p.variant, JSON.parse(p.images)[0], p.price_cents, qty,
      );
      const trail = { processing: ['processing'], shipped: ['processing', 'shipped'], delivered: ['processing', 'shipped', 'delivered'], cancelled: ['processing', 'cancelled'] };
      for (const s of trail[status]) run("INSERT INTO order_events (order_id, status, actor, created_at) VALUES (?, ?, 'demo', datetime('now', ?))", id, s, when);
      if (status === 'delivered') {
        const [rating, title, body] = opinions[random(opinions.length)];
        run('INSERT OR IGNORE INTO reviews (product_id, user_id, rating, title, body, status) VALUES (?, ?, ?, ?, ?, ?)', p.id, ids[who], rating, title, body, random(6) === 0 ? 'pending' : 'approved');
      }
    }
    run("UPDATE variants SET stock = 0 WHERE sku = 'AU-007-1'");
    run("UPDATE variants SET stock = 2 WHERE sku IN ('AU-014-2', 'AU-018-1', 'AU-006-3')");
    run("INSERT INTO messages (name, email, subject, body) VALUES ('Jonah Whitlock', 'jonah@aura.test', 'Strap sizing', 'Does the Midnight Field strap fit a 19 cm wrist?')");
  });
  console.log('Demo data loaded. Sign in with demo-admin@aura.test, staff@aura.test or customer@aura.test, password demo1234.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await seedCatalogue();
  if (process.argv.includes('--demo')) await seedDemo();
  db.close();
}
