import { useState } from 'react';
import { Link } from 'react-router';
import { useTitle } from '../lib';
import { Head, List, useAction } from './shared';

function StockCell({ item, reload }) {
  const act = useAction();
  const [value, setValue] = useState(String(item.stock));
  const changed = value !== String(item.stock);
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); act(`/admin/inventory/${item.id}`, { method: 'PATCH', body: { stock: Number(value) } }, 'Stock updated', reload); }}>
      <input className="stock-input" type="number" min="0" step="1" required value={value} onChange={(e) => setValue(e.target.value)} aria-label={`Stock of ${item.name}, ${item.variant}`} />
      <button className="btn small" disabled={!changed}>Save</button>
    </form>
  );
}

export default function Inventory() {
  useTitle('Inventory');
  const [low, setLow] = useState(false);
  return (
    <>
      <Head title="Inventory" />
      <div className="tabs" role="group" aria-label="Filter by stock">
        <button aria-pressed={!low} onClick={() => setLow(false)}>All</button>
        <button aria-pressed={low} onClick={() => setLow(true)}>Low or sold out</button>
      </div>
      <List
        path="/admin/inventory" query={low ? '&low=1' : ''} searchLabel="Search by name or SKU" empty="Nothing to show" columns={['Product', 'Option', 'SKU', 'Stock']}
        row={(v, reload) => (
          <tr key={`${v.id}-${v.stock}`}>
            <td><Link to={`/admin/products/${v.product_id}`}>{v.name}</Link></td>
            <td>{v.variant}</td>
            <td className="muted">{v.sku}</td>
            <td><StockCell item={v} reload={reload} /></td>
          </tr>
        )}
      />
    </>
  );
}
