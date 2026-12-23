import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote, Loading } from '../components/ui';
import { useApi, useTitle } from '../lib';
import { useStore } from '../store';
import { Head } from './shared';

const dayLabel = (day) => new Date(`${day}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// Rounds the axis top up to a clean 1, 2 or 5 step.
function niceMax(max) {
  const base = 10 ** Math.floor(Math.log10(max || 1));
  return [1, 2, 5, 10].map((n) => n * base).find((n) => n >= max);
}

function RevenueChart({ days }) {
  const { money } = useStore();
  const [active, setActive] = useState(null);
  const top = niceMax(Math.max(...days.map((d) => d.revenue), 10000));
  const focus = days[active];
  return (
    <section className="panel">
      <h2>Revenue by day, last 30 days</h2>
      <div className="chart" onMouseLeave={() => setActive(null)}>
        <div className="chart-axis" aria-hidden="true">{[1, 0.5, 0].map((f) => <span key={f}>{money(top * f)}</span>)}</div>
        <div className="chart-plot" role="img" aria-label="Column chart of daily revenue. The same numbers are in the table below.">
          {days.map((d, i) => (
            <div key={d.day} className={`chart-band ${active === i ? 'on' : ''}`} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}>
              <i style={{ height: `${(d.revenue / top) * 100}%` }} />
            </div>
          ))}
          {focus && (
            <p className="chart-tip" style={{ left: `${Math.min(88, Math.max(12, ((active + 0.5) / days.length) * 100))}%` }}>
              <strong>{money(focus.revenue)}</strong>{dayLabel(focus.day)}, {focus.orders} {focus.orders === 1 ? 'order' : 'orders'}
            </p>
          )}
        </div>
        <div className="chart-days" aria-hidden="true">{[0, 10, 20, 29].map((i) => <span key={i}>{dayLabel(days[i].day)}</span>)}</div>
      </div>
      <details>
        <summary>View as table</summary>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Day</th><th scope="col">Orders</th><th scope="col">Revenue</th></tr></thead>
            <tbody>{days.map((d) => <tr key={d.day}><td>{dayLabel(d.day)}</td><td>{d.orders}</td><td>{money(d.revenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Tile({ label, value, now, before }) {
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="tile">
      <p>{label}</p>
      <strong>{value}</strong>
      {change !== null && <small className={change < 0 ? 'down' : 'up'}>{change > 0 && '+'}{change}% vs previous 30 days</small>}
    </div>
  );
}

export default function Dashboard() {
  useTitle('Overview');
  const { money } = useStore();
  const { data: d, error, reload } = useApi('/admin/dashboard');
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!d) return <Loading />;
  const average = (p) => (p.orders ? p.revenue / p.orders : 0);
  const todo = [
    [d.to_ship, 'Orders to ship', '/admin/orders?status=processing'],
    [d.returns, 'Returns', '/admin/orders?status=return_requested'],
    [d.pending_reviews, 'Reviews to approve', '/admin/reviews'],
    [d.open_messages, 'Open messages', '/admin/messages'],
  ];
  return (
    <>
      <Head title="Overview" />
      <nav className="todo" aria-label="Needs attention">
        {todo.map(([n, label, to]) => <Link key={label} to={to}>{label} <strong>{n}</strong></Link>)}
      </nav>
      <div className="tiles">
        <Tile label="Revenue, 30 days" value={money(Math.round(d.current.revenue / 100) * 100)} now={d.current.revenue} before={d.previous.revenue} />
        <Tile label="Orders, 30 days" value={d.current.orders} now={d.current.orders} before={d.previous.orders} />
        <Tile label="Average order" value={money(Math.round(average(d.current) / 100) * 100)} now={average(d.current)} before={average(d.previous)} />
        <Tile label="Customers" value={d.customers} />
      </div>
      <RevenueChart days={d.days} />
      <div className="admin-cols">
        <section className="panel">
          <h2>Best sellers, 30 days</h2>
          {!d.top.length && <p className="muted">No sales yet.</p>}
          <ul className="mini-list">
            {d.top.map((p) => <li key={p.name}><img src={p.image} alt="" width="40" height="50" /><span>{p.name}<small className="muted">{p.sold} sold</small></span><span>{money(p.revenue)}</span></li>)}
          </ul>
        </section>
        <section className="panel">
          <h2>Low stock</h2>
          {!d.low_stock.length && <p className="muted">Everything is well stocked.</p>}
          <ul className="mini-list">
            {d.low_stock.map((v) => <li key={`${v.id}${v.variant}`}><span><Link to={`/admin/products/${v.id}`}>{v.name}</Link><small className="muted">{v.variant}</small></span><span className={v.stock ? '' : 'down'}>{v.stock ? `${v.stock} left` : 'Sold out'}</span></li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
