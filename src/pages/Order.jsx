import { useState } from 'react';
import { Check, Printer } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { AddressText } from '../components/AddressFields';
import { Totals } from '../components/BagLines';
import { Dialog, ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, formatDate, formatDateTime, STATUS, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';

const STEPS = ['processing', 'shipped', 'delivered'];

export default function Order() {
  const { number } = useParams();
  const [params] = useSearchParams();
  const { money, notify } = useStore();
  const [dialog, setDialog] = useState(null);
  const query = `?key=${encodeURIComponent(params.get('key') ?? '')}`;
  const { data: o, error, reload } = useApi(`/orders/${encodeURIComponent(number)}${query}`);
  useTitle(`Order ${number}`);

  const act = useSubmit(async (f) => {
    await api(`/orders/${number}/${dialog}${query}`, { method: 'POST', body: f });
    notify(dialog === 'cancel' ? 'Order cancelled' : 'Return requested');
    setDialog(null);
    reload();
  });

  if (error) {
    return (
      <div className="page container narrow">
        <ErrorNote error={error} retry={error.status === 404 ? undefined : reload} />
        <Link className="link" to="/track">Look it up with your email</Link>
      </div>
    );
  }
  if (!o) return <Loading />;
  const step = STEPS.indexOf(o.status);
  return (
    <div className="page container order-page">
      <header className="order-head">
        <div>
          <h1>{params.get('placed') && o.status === 'processing' ? 'Thank you. Your order is in.' : `Order ${o.number}`}</h1>
          <p className="muted">{o.number}, placed {formatDate(o.created_at)}. Updates go to {o.email}.</p>
        </div>
        <button className="btn ghost small no-print" onClick={() => window.print()}><Printer size={16} /> Print invoice</button>
      </header>

      {step >= 0 ? (
        <ol className="tracker">
          {STEPS.map((s, i) => <li key={s} className={i <= step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}><span>{i <= step && <Check size={14} />}</span>{STATUS[s]}</li>)}
        </ol>
      ) : (
        <p className="notice">{STATUS[o.status]}{o.payment_status === 'refunded' && '. Your payment has been refunded.'}</p>
      )}
      {o.pay_url && <a className="btn no-print" href={o.pay_url}>Complete payment</a>}
      {o.tracking && <p>Tracking number: <strong>{o.tracking}</strong></p>}

      <div className="checkout-layout">
        <div>
          <ul className="summary-lines large">
            {o.items.map((i) => (
              <li key={i.id}>
                <img src={i.image} alt="" width="84" height="105" />
                <span>{i.slug ? <Link to={`/product/${i.slug}`}>{i.name}</Link> : i.name}<small className="muted">{i.variant}, qty {i.qty}</small></span>
                <span>{money(i.price_cents * i.qty, o.currency)}</span>
              </li>
            ))}
          </ul>
          <h2>History</h2>
          <ul className="history">
            {o.events.map((e, i) => <li key={i}><strong>{STATUS[e.status]}</strong><span className="muted">{formatDateTime(e.created_at)}</span>{e.note && <p>{e.note}</p>}</li>)}
          </ul>
        </div>
        <aside className="summary">
          <h2>Summary</h2>
          <Totals order={o} />
          <h3>Delivering to</h3>
          <AddressText a={o.address} />
          <h3>Payment</h3>
          <p>{o.payment_method === 'cod' ? 'Cash on delivery' : 'Card'}, {o.payment_status}</p>
          {o.gift_note && <><h3>Gift note</h3><p>{o.gift_note}</p></>}
          <div className="no-print stack">
            {['pending_payment', 'processing'].includes(o.status) && <button className="btn ghost wide" onClick={() => setDialog('cancel')}>Cancel order</button>}
            {o.status === 'delivered' && <button className="btn ghost wide" onClick={() => setDialog('return')}>Request a return</button>}
          </div>
        </aside>
      </div>

      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} title={dialog === 'cancel' ? 'Cancel this order?' : 'Request a return'}>
        <form className="stack" onSubmit={act.onSubmit}>
          {dialog === 'cancel' ? <p>This cannot be undone. Any card payment is refunded in full.</p> : <Field label="What went wrong?" name="reason" as="textarea" rows={4} maxLength={500} required />}
          <FormError>{act.error}</FormError>
          <button className="btn" disabled={act.busy}>{dialog === 'cancel' ? 'Cancel order' : 'Send request'}</button>
        </form>
      </Dialog>
    </div>
  );
}

export function Track() {
  useTitle('Track an order');
  const navigate = useNavigate();
  const { onSubmit, busy, error } = useSubmit(async (f) => {
    const o = await api('/track', { method: 'POST', body: f });
    navigate(`/order/${o.number}?key=${o.token}`);
  });
  return (
    <div className="page container narrow">
      <h1>Track an order</h1>
      <p className="lead">Your order number is in your confirmation. It starts with AU.</p>
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Order number" name="number" autoCapitalize="characters" required />
        <Field label="Email used for the order" name="email" type="email" autoComplete="email" required />
        <FormError>{error}</FormError>
        <button className="btn" disabled={busy}>Find my order</button>
      </form>
    </div>
  );
}
