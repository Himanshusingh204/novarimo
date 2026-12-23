import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { AddressText } from '../components/AddressFields';
import { Totals } from '../components/BagLines';
import { ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, formatDate, formatDateTime, STATUS, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';
import { Head, List } from './shared';

export default function Orders() {
  useTitle('Orders');
  const { money, user } = useStore();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  return (
    <>
      <Head title="Orders">
        {user.role === 'admin' && <a className="btn ghost small" href="/api/admin/export/orders.csv" download><Download size={16} /> Export CSV</a>}
      </Head>
      <div className="tabs" role="group" aria-label="Filter by status">
        {['', ...Object.keys(STATUS)].map((s) => <button key={s} aria-pressed={s === status} onClick={() => setParams(s ? { status: s } : {})}>{STATUS[s] ?? 'All'}</button>)}
      </div>
      <List
        path="/admin/orders" query={`&status=${encodeURIComponent(status)}`} searchLabel="Search by number or email" empty="No orders here"
        columns={['Order', 'Date', 'Customer', 'Status', 'Payment', 'Items', 'Total']}
        row={(o) => (
          <tr key={o.number}>
            <td><Link to={`/admin/orders/${o.number}`}>{o.number}</Link></td>
            <td>{formatDate(o.created_at)}</td>
            <td>{o.email}</td>
            <td><span className={`status ${o.status}`}>{STATUS[o.status]}</span></td>
            <td>{o.payment_method === 'cod' ? 'Cash' : 'Card'}, {o.payment_status}</td>
            <td>{o.item_count}</td>
            <td>{money(o.total_cents, o.currency)}</td>
          </tr>
        )}
      />
    </>
  );
}

const ACTIONS = { shipped: 'Mark as shipped', delivered: 'Mark as delivered', cancelled: 'Cancel order', refunded: 'Refund order', return_requested: 'Open a return' };

export function OrderDetail() {
  const { number } = useParams();
  useTitle(`Order ${number}`);
  const { money, user, notify } = useStore();
  const { data: o, error, reload } = useApi(`/admin/orders/${encodeURIComponent(number)}`);
  const [choice, setChoice] = useState('');
  const { onSubmit, busy, error: formError } = useSubmit(async (f) => {
    await api(`/admin/orders/${number}/status`, { method: 'POST', body: { ...f, restock: f.restock === 'on' } });
    notify('Order updated');
    setChoice('');
    reload();
  });
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!o) return <Loading />;
  const next = o.next.filter((s) => user.role === 'admin' || (s !== 'refunded' && !(s === 'cancelled' && o.payment_status === 'paid')));
  const status = next.includes(choice) ? choice : next[0];
  const stops = ['cancelled', 'refunded'].includes(status);
  return (
    <>
      <Head title={`Order ${o.number}`}>
        <span className={`status ${o.status}`}>{STATUS[o.status]}</span>
        <button className="btn ghost small no-print" onClick={() => window.print()}><Printer size={16} /> Print packing slip</button>
      </Head>
      <div className="admin-cols wide-left">
        <div>
          <section className="panel">
            <h2>Items</h2>
            <ul className="mini-list">
              {o.items.map((i) => <li key={i.id}><img src={i.image} alt="" width="40" height="50" /><span>{i.name}<small className="muted">{i.variant}, qty {i.qty}</small></span><span>{money(i.price_cents * i.qty, o.currency)}</span></li>)}
            </ul>
            <Totals order={o} />
          </section>
          <section className="panel">
            <h2>History</h2>
            <ul className="history">{o.events.map((e, i) => <li key={i}><strong>{STATUS[e.status]}</strong><span className="muted">{formatDateTime(e.created_at)} by {e.actor}</span>{e.note && <p>{e.note}</p>}</li>)}</ul>
          </section>
        </div>
        <div>
          {next.length > 0 && (
            <form className="panel stack no-print" onSubmit={onSubmit}>
              <h2>Update</h2>
              <Field label="Next step" name="status" as="select" value={status} onChange={(e) => setChoice(e.target.value)}>
                {next.map((s) => <option key={s} value={s}>{o.status === 'return_requested' && s === 'delivered' ? 'Decline return' : ACTIONS[s]}</option>)}
              </Field>
              {status === 'shipped' && <Field label="Tracking number (optional)" name="tracking" />}
              <Field label="Note (optional)" name="note" as="textarea" rows={2} maxLength={500} hint="The customer can read this." />
              {stops && <label className="check"><input type="checkbox" name="restock" defaultChecked />Put items back in stock</label>}
              {stops && o.payment_status === 'paid' && <p className="muted">{o.payment_method === 'stripe' ? `Stripe will refund ${money(o.total_cents, o.currency)}.` : 'Return the cash yourself. This only records it.'}</p>}
              <FormError>{formError}</FormError>
              <button className="btn" disabled={busy}>{busy ? 'Saving' : 'Update order'}</button>
            </form>
          )}
          <section className="panel">
            <h2>Customer</h2>
            <p>{o.email}</p>
            <AddressText a={o.address} />
            <p className="muted">{o.shipping_method === 'express' ? 'Express' : 'Standard'} shipping. {o.payment_method === 'cod' ? 'Cash on delivery' : 'Card'}, {o.payment_status}.</p>
            {o.tracking && <p>Tracking: {o.tracking}</p>}
            {o.gift_note && <><h3>Gift note</h3><p>{o.gift_note}</p></>}
          </section>
        </div>
      </div>
    </>
  );
}
