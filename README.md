# AURA

A complete online store for watches, jewellery, eyewear and leather goods, with its own back office. React in front, Node and SQLite behind, all in one process.

![AURA home page](docs/screenshots/home.jpg)

## Run it

You need [Node.js 24](https://nodejs.org) or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first start creates 30 products and an admin account, and prints the admin password once in the terminal.

To try it with sample orders and customers:

```bash
npm run seed:demo
```

| Role | Email | Password |
|---|---|---|
| Admin | demo-admin@aura.test | demo1234 |
| Staff | staff@aura.test | demo1234 |
| Customer | customer@aura.test | demo1234 |

Never load the demo data on a public site. To start again, stop the app and delete the `data` folder.

## Screenshots

| Shop | Product |
|---|---|
| ![Shop with filters](docs/screenshots/shop.jpg) | ![Product page](docs/screenshots/product.jpg) |
| **Bag** | **Checkout** |
| ![Bag drawer](docs/screenshots/bag.jpg) | ![Checkout](docs/screenshots/checkout.jpg) |
| **Dashboard** | **Orders** |
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Order list](docs/screenshots/admin-orders.jpg) |
| **Product editor** | **Order tracking** |
| ![Product editor](docs/screenshots/admin-product.jpg) | ![Order page](docs/screenshots/order.jpg) |
| **Lookbook** | **Journal** |
| ![Lookbook](docs/screenshots/lookbook.jpg) | ![Journal](docs/screenshots/journal.jpg) |

<img src="docs/screenshots/mobile.jpg" alt="Home page on a phone" width="280">

## What it does

**Shoppers** can search, filter, compare, save to a wishlist, check out as a guest, use discount codes, add a gift note, track, cancel and return orders, print invoices, review what they bought and ask for back-in-stock emails. There is also a gift guide, lookbook, journal and size guide, and the store can be installed as an app.

**Staff** can run orders, products, photos, stock, categories, the journal, reviews and messages.

**Admins** can also refund, manage people and roles, create coupons, change shipping, tax and currency, and export CSV files.

## Settings

Copy `.env.example` to `.env`. Every line is explained there. Without Stripe keys the store offers cash on delivery only. Without `SMTP_URL`, emails (password resets included) are printed in the terminal.

## Put it online

**Your own server, with HTTPS.** Point your domain at it. In `.env`, set `PUBLIC_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `TRUST_PROXY=1`. Then:

```bash
DOMAIN=shop.example.com docker compose --profile https up -d --build
```

**This computer only:** `docker compose up -d --build`

**Render:** push to GitHub, choose New, then Blueprint, and pick the repository. The disk needs a paid instance. Without one, all orders are lost on every restart, so do not use free hosting that has no permanent storage. Static hosts such as GitHub Pages cannot run the server.

**Back up** with `npm run backup` (in Docker: `docker compose exec store node server/backup.js`), and copy the file and `data/uploads` somewhere else.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development, with live reload |
| `npm run build`, then `npm start` | Production |
| `npm test` | API tests |
| `npm run test:browser` | Checks every page and a full purchase in Chrome, and refreshes the screenshots. Build first |
| `npm run lint` | Code checks |
| `npm run backup` | Copies the database |
| `npm run set-password -- you@example.com "new password"` | Gets you back in if you forget your password |

## More

- [Architecture](docs/ARCHITECTURE.md): system design, network, data model, security, scaling
- [Master plan](docs/MASTER_PLAN.md): decisions, what is done, what to do before selling

Photos are from [Unsplash](https://unsplash.com/license) and are placeholders. Some show other companies' watches and bags. Replace them before selling anything.
