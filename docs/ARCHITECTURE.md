# Architecture

AURA is a modular monolith: one Node process serves the API and the built React app, with SQLite on the same disk. For a store run by one person or a small team, that means one thing to deploy, no network hop to the database and no cross-origin setup. The [scaling path](#scaling-path) says when to change it.

## System context and network

```mermaid
flowchart LR
  B[Browser] -- "HTTPS 443" --> P["Caddy or host proxy<br/>TLS, compression"]
  subgraph private["Private network"]
    P -- "HTTP 3000" --> A["Node 24 + Express<br/>API and React build"]
    A --> D[("SQLite, WAL mode")]
    A --> U[["Uploaded photos"]]
  end
  A -- HTTPS --> S[Stripe API]
  S -- "Signed webhook" --> P
  B -- "Hosted card page" --> S
  A -- "SMTP over TLS" --> M[Mail provider]
```

- **Ports.** Only 80 and 443 are public. Compose binds the app's port 3000 to 127.0.0.1, so visitors cannot bypass the proxy.
- **TLS** ends at the proxy. Set `TRUST_PROXY=1` so the app sees the real client IP (for rate limits) and marks cookies `Secure`.
- **DNS.** Point an A or AAAA record at the server. Caddy then gets the certificate.
- **Same origin.** The app and API share one origin, so there is no CORS to open up.
- **Caching.** Hashed assets and uploads are cached for a year, other public files for an hour. HTML revalidates and API responses are never stored. A CDN can sit in front without changes.

## Code layout

| Part | Job |
|---|---|
| `server/index.js` | Starts up, seeds on first run, shuts down cleanly |
| `server/app.js` | Middleware order, webhook, static files, page metadata, errors |
| `server/routes/` | HTTP only: `store` (public), `account` (signed in), `admin` (staff and admin) |
| `server/orders.js` | Pricing, stock, status rules, payments. The only place that changes an order |
| `server/auth.js`, `validate.js`, `mail.js`, `db.js` | Sessions and roles, input checks, email, schema and queries |
| `src/pages`, `src/components` | Storefront |
| `src/admin` | Dashboard, loaded only when opened |

## Request path

```mermaid
flowchart LR
  R[Request] --> H[Security headers] --> L[Rate limit] --> O[Origin check] --> J[JSON, 200 KB max] --> S[Session] --> G[Role check] --> V[Validation] --> T[(Transaction)]
```

## Data model

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : has
  USERS ||--o{ ADDRESSES : saves
  USERS ||--o{ WISHLIST : saves
  USERS |o--o{ ORDERS : places
  USERS ||--o{ REVIEWS : writes
  CATEGORIES ||--o{ PRODUCTS : groups
  PRODUCTS ||--|{ VARIANTS : "sold as"
  PRODUCTS ||--o{ REVIEWS : receives
  VARIANTS ||--o{ STOCK_ALERTS : "watched by"
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--|{ ORDER_EVENTS : logs
```

Also stored: journal posts, coupons, password resets, subscribers, messages and settings. Money is whole cents. Order items copy the name, photo and price, so later product edits never rewrite an old order.

## Checkout

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as SQLite
  participant S as Stripe
  B->>A: Order: item ids, quantities, address, code
  A->>D: One transaction: price, check stock, reserve, save
  alt Cash on delivery
    A-->>B: Confirmed
  else Card
    A->>S: Create checkout session (31 minutes)
    A-->>B: Go to Stripe
    S->>A: Signed webhook: paid or expired
    A->>D: Mark paid, or cancel and restock
  end
```

The browser never sends a price. The write transaction stops two people buying the last item. If a webhook is missed, opening the order asks Stripe directly.

## Order states

```mermaid
stateDiagram-v2
  [*] --> pending_payment : card
  [*] --> processing : cash
  pending_payment --> processing : paid
  pending_payment --> cancelled
  processing --> shipped
  processing --> cancelled
  shipped --> delivered
  delivered --> return_requested
  delivered --> refunded
  return_requested --> refunded
  return_requested --> delivered : declined
```

## Roles

| Can | Customer | Staff | Admin |
|---|:-:|:-:|:-:|
| Shop, review, return | Yes | Yes | Yes |
| Orders, products, categories, stock, journal | | Yes | Yes |
| Approve reviews, answer messages | | Yes | Yes |
| Refund, or cancel a paid order | | | Yes |
| People, coupons, settings, exports | | | Yes |

The server enforces every row. The interface only hides what would be refused.

## Security

- Passwords use scrypt with a salt each. Session and reset tokens are stored only as hashes.
- Cookies are `HttpOnly` and `SameSite=Lax`. Writes from another origin are refused.
- All SQL is parameterised. A content security policy blocks inline scripts.
- Sign-in, reset, contact and order endpoints are rate limited.
- Uploads are checked by content, renamed and limited to 6 MB. SVG is refused.
- Card details never reach this server.

## Failure behaviour

| If this fails | Then |
|---|---|
| Email | Logged. The order still succeeds |
| Stripe, at checkout | The order is cancelled, stock returns, the buyer is told |
| Stripe, at refund | Nothing changes and the admin sees an error |
| The process | Docker restarts it. Committed orders are on disk |
| The disk | Restore a backup. **Copy backups to another machine** |

## Scaling path

1. **More page views:** add a CDN.
2. **Large catalogue or slow search:** use SQLite full-text search.
3. **More than one app server:** move to PostgreSQL, put photos in object storage, and share rate limits through Redis. Queries live in `server/`, so the frontend does not change.
4. **Lots of email:** move sending to a queue with retries.

Stay on one process until step 3. SQLite here must not be shared by several servers.
