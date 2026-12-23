import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { AddressText } from '../components/AddressFields';
import { ErrorNote, Loading, Rating } from '../components/ui';
import { formatDate, STATUS, useApi, useTitle } from '../lib';
import { useStore } from '../store';
import { Head } from './shared';

export default function Person() {
  const { id } = useParams();
  const { money } = useStore();
  const { data: u, error, reload } = useApi(`/admin/users/${id}`);
  useTitle(u?.name ?? 'Person');
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!u) return <Loading />;
  return (
    <>
      <Link className="link back" to="/admin/customers"><ArrowLeft size={16} /> People</Link>
      <Head title={u.name}><a className="btn ghost small" href={`mailto:${encodeURIComponent(u.email)}`}>Send email</a></Head>
      <p className="muted admin-note">{u.email}. Joined {formatDate(u.created_at)}. Role: {u.role}{!u.active && ', disabled'}.</p>
      <div className="admin-cols wide-left">
        <section className="panel">
          <h2>Orders</h2>
          {!u.orders.length ? <p className="muted">No orders yet.</p> : (
            <div className="table-wrap"><table>
              <thead><tr>{['Order', 'Date', 'Status', 'Total'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>{u.orders.map((o) => (
                <tr key={o.number}><td><Link to={`/admin/orders/${o.number}`}>{o.number}</Link></td><td>{formatDate(o.created_at)}</td><td><span className={`status ${o.status}`}>{STATUS[o.status]}</span></td><td>{money(o.total_cents, o.currency)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
        <div>
          <section className="panel"><h2>Addresses</h2>{u.addresses.length ? <div className="address-list">{u.addresses.map((a) => <AddressText key={a.id} a={a} />)}</div> : <p className="muted">None saved.</p>}</section>
          <section className="panel"><h2>Reviews</h2>{u.reviews.length ? <ul className="mini-list">{u.reviews.map((r) => <li key={r.id}><span>{r.title}<small className="muted">{r.product}, {r.status}</small></span><Rating value={r.rating} /></li>)}</ul> : <p className="muted">None yet.</p>}</section>
        </div>
      </div>
    </>
  );
}
