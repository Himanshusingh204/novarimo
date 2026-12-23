import { Link } from 'react-router';
import { useApi } from '../lib';
import { useStore } from '../store';
import { ErrorNote, Stepper } from './ui';

export function useQuote({ coupon = '', shipping_method = 'standard' } = {}) {
  const { bag } = useStore();
  return useApi(bag.length ? '/quote' : null, bag.length ? JSON.stringify({ items: bag, coupon, shipping_method }) : undefined);
}

export function BagLines({ quote, onNavigate }) {
  const { bag, setQty, money } = useStore();
  if (quote.error) return <ErrorNote error={quote.error} retry={quote.reload} />;
  const lines = (quote.data ?? quote.stale)?.lines;
  if (!lines) return <div className="skeleton" style={{ height: 120 }} />;
  return (
    <ul className="bag-lines">
      {lines.map((l) => {
        const qty = bag.find((b) => b.variant_id === l.variant_id)?.qty;
        if (!qty) return null;
        if (!l.name) {
          return (
            <li key={l.variant_id} className="bag-gone">
              <span>This item is no longer sold</span>
              <button className="link" onClick={() => setQty(l.variant_id, 0)}>Remove</button>
            </li>
          );
        }
        return (
          <li key={l.variant_id}>
            <img src={l.image} alt="" width="84" height="105" />
            <div>
              <Link to={`/product/${l.slug}`} onClick={onNavigate}>{l.name}</Link>
              <p className="muted">{l.variant}</p>
              {l.unavailable && <p className="form-error">{l.stock ? `Only ${l.stock} left` : 'Sold out'}</p>}
              <Stepper value={qty} onChange={(n) => setQty(l.variant_id, n)} label={`Quantity of ${l.name}`} />
            </div>
            <div className="bag-line-end">
              <span>{money(l.price_cents * qty)}</span>
              <button className="link" onClick={() => setQty(l.variant_id, 0)} aria-label={`Remove ${l.name}`}>Remove</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Totals({ order }) {
  const { money } = useStore();
  const m = (cents) => money(cents, order.currency);
  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{m(order.subtotal_cents)}</dd></div>
      {order.discount_cents > 0 && <div><dt>Discount ({order.coupon_code})</dt><dd>-{m(order.discount_cents)}</dd></div>}
      <div><dt>Shipping</dt><dd>{order.shipping_cents ? m(order.shipping_cents) : 'Free'}</dd></div>
      {order.tax_cents > 0 && <div><dt>Tax</dt><dd>{m(order.tax_cents)}</dd></div>}
      <div className="grand"><dt>Total</dt><dd>{m(order.total_cents)}</dd></div>
    </dl>
  );
}
