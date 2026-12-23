# Master plan

**Goal:** a complete premium store that one person can run, on one server, with nothing essential missing.

**Starting point:** a one-page React mock-up of a watch, with buttons that did nothing.

## Decisions

| Decision | Why |
|---|---|
| Keep the AURA look: near-black, gold, Outfit | It already had an identity worth building on |
| One Node process and SQLite | Free to run, one file to back up, no services to manage |
| Bag kept in the browser, priced by the server | Guests can shop, and prices cannot be tampered with |
| Stripe's hosted page, plus cash on delivery | No card data here, and the store works before Stripe is set up |
| Platform features before packages | Native dialogs, Node's own SQLite, scrypt and test runner |

## Done

- [x] **Store:** home, shop with filters and sorting, instant search, product pages, compare, recently viewed, collections, gift guide, lookbook
- [x] **Content:** journal with an editor, size guide, care and warranty, accessibility
- [x] **App:** installable, with an offline page
- [x] **Buying:** bag, codes, shipping options, tax, gift notes, guest checkout, tracking, cancel, return, invoice
- [x] **Accounts:** register, sign in, password reset, orders, addresses, wishlist, verified reviews
- [x] **Back office:** revenue, orders, products, photos, inventory, categories, journal, reviews, messages, people, coupons, settings, exports
- [x] **Roles:** customer, staff, admin
- [x] **Quality:** API tests, browser check at desktop and phone widths, lint, CI
- [x] **Delivery:** Docker, HTTPS proxy, Render blueprint, backups, documentation

## Before selling to the public

1. Replace the sample products and photos. Several show other companies' logos.
2. Review the warranty, returns, privacy and terms text. It is a starting draft, not legal advice.
3. Add Stripe and email keys, then make one real purchase and refund.
4. Schedule backups and copy them off the server.

## Later, if needed

**Razorpay** for UPI and Indian cards is the most useful next step if you sell in India. After that: light theme, loyalty points, gift cards, several languages, two-step sign-in for staff, courier labels.
