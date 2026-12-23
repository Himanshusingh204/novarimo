import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import AddressFields, { pickAddress } from '../components/AddressFields';
import { Totals, useQuote } from '../components/BagLines';
import { Empty, ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';

export default function Checkout() {
  useTitle('Checkout');
  const { bag, clearBag, user, config, money } = useStore();
  const navigate = useNavigate();
  const [shipping, setShipping] = useState('standard');
  const [coupon, setCoupon] = useState('');
  const [couponText, setCouponText] = useState('');
  const [addressIndex, setAddressIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const addresses = useApi(user ? '/account/addresses' : null);
  const quote = useQuote({ coupon, shipping_method: shipping });
  const q = quote.data ?? quote.stale;

  const { onSubmit, busy, error } = useSubmit(async (f) => {
    const order = await api('/orders', {
      method: 'POST',
      body: {
        email: f.email,
        address: pickAddress(f),
        items: bag,
        coupon: quote.data?.coupon_code,
        shipping_method: shipping,
        payment_method: f.payment_method,
        gift_note: f.gift_note,
        save_address: f.save_address === 'on',
      },
    });
    setLeaving(true);
    clearBag();
    if (order.redirect) window.location.assign(order.redirect);
    else navigate(`/order/${order.number}?key=${order.token}&placed=1`, { replace: true });
  });

  if (leaving || user === undefined || !config || addresses.loading) return <Loading />;
  if (!bag.length) {
    return (
      <div className="page container">
        <h1>Checkout</h1>
        <Empty title="Your bag is empty"><p>Add a piece before checking out.</p><Link className="btn" to="/shop">Browse the shop</Link></Empty>
      </div>
    );
  }
  const saved = addresses.data ?? [];
  const blocked = q?.lines.some((l) => l.unavailable);
  return (
    <div className="page container">
      <h1>Checkout</h1>
      <div className="checkout-layout">
        <form id="checkout" className="checkout-form" onSubmit={onSubmit}>
          <section>
            <h2>Contact</h2>
            {user ? <p>Signed in as {user.email}</p> : (
              <>
                <Field label="Email" name="email" type="email" autoComplete="email" hint="For your order confirmation and tracking." required />
                <p className="muted">Have an account? <Link className="link" to="/login?next=/checkout">Sign in</Link></p>
              </>
            )}
          </section>
          <section>
            <h2>Delivery address</h2>
            {saved.length > 0 && (
              <Field label="Saved addresses" as="select" value={addressIndex} onChange={(e) => setAddressIndex(Number(e.target.value))}>
                {saved.map((a, i) => <option key={a.id} value={i}>{a.name}, {a.line1}, {a.city}</option>)}
                <option value={-1}>Use a new address</option>
              </Field>
            )}
            <AddressFields key={`${addressIndex}-${saved.length}`} value={saved[addressIndex]} />
            {user && <label className="check"><input type="checkbox" name="save_address" defaultChecked={!saved.length} />Save this address</label>}
          </section>
          <section>
            <h2>Shipping</h2>
            <div className="choices">
              {[['standard', 'Standard', '3 to 5 working days'], ['express', 'Express', '1 to 2 working days']].map(([id, name, time]) => (
                <label key={id} className="choice">
                  <input type="radio" name="shipping" checked={shipping === id} onChange={() => setShipping(id)} />
                  <span><strong>{name}</strong><small className="muted">{time}</small></span>
                  <span>{q && (q.shipping_options[id] ? money(q.shipping_options[id]) : 'Free')}</span>
                </label>
              ))}
            </div>
          </section>
          <section>
            <h2>Payment</h2>
            <div className="choices">
              {config.card_payments && (
                <label className="choice"><input type="radio" name="payment_method" value="stripe" defaultChecked /><span><strong>Card</strong><small className="muted">You will pay on Stripe's secure page.</small></span></label>
              )}
              <label className="choice"><input type="radio" name="payment_method" value="cod" defaultChecked={!config.card_payments} /><span><strong>Cash on delivery</strong><small className="muted">Pay the courier when your order arrives.</small></span></label>
            </div>
          </section>
          <Field label="Gift note (optional)" name="gift_note" as="textarea" rows={3} maxLength={300} hint="Handwritten on a card and placed in the box." />
        </form>

        <aside className="summary">
          <h2>Summary</h2>
          {quote.error && <ErrorNote error={quote.error} retry={quote.reload} />}
          <ul className="summary-lines">
            {q?.lines.map((l) => (
              <li key={l.variant_id}>
                {l.image && <img src={l.image} alt="" width="56" height="70" />}
                <span>{l.name ?? 'Unavailable item'}<small className="muted">{l.variant && `${l.variant}, `}qty {l.qty}</small>{l.unavailable && <small className="form-error">Not available in this quantity</small>}</span>
                <span>{l.price_cents && money(l.price_cents * l.qty)}</span>
              </li>
            ))}
          </ul>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); setCoupon(couponText.trim()); }}>
            <Field label="Discount code" value={couponText} onChange={(e) => setCouponText(e.target.value)} autoComplete="off" />
            <button className="btn ghost">Apply</button>
            <FormError>{quote.data?.coupon_error}</FormError>
          </form>
          {q && <Totals order={q} />}
          <FormError>{error || (blocked && 'Update your bag: something is no longer available.')}</FormError>
          {blocked && <Link className="link" to="/bag">Edit bag</Link>}
          <button className="btn wide" form="checkout" disabled={busy || blocked || !quote.data}>{busy ? 'Placing order' : 'Place order'}</button>
        </aside>
      </div>
    </div>
  );
}
