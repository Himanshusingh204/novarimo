import { Link } from 'react-router';
import { Price } from '../components/ProductCard';
import { Empty, ErrorNote, Loading, Rating } from '../components/ui';
import { useApi, useTitle } from '../lib';
import { useStore } from '../store';

export default function Compare() {
  useTitle('Compare');
  const { compare, toggleCompare } = useStore();
  const { data, stale, error, reload } = useApi(compare.length ? `/products?ids=${compare.join(',')}` : null);
  const items = (data ?? stale)?.items.filter((p) => compare.includes(p.id));
  const keys = [...new Set(items?.flatMap((p) => Object.keys(p.specs)))];
  return (
    <div className="page container">
      <h1>Compare</h1>
      {!compare.length ? (
        <Empty title="Nothing to compare yet"><p>Tap the scales on up to four pieces to see them side by side.</p><Link className="btn" to="/shop">Browse the shop</Link></Empty>
      ) : error ? <ErrorNote error={error} retry={reload} /> : !items ? <Loading /> : (
        <div className="table-wrap">
          <table className="compare">
            <thead>
              <tr>
                <td />
                {items.map((p) => (
                  <th key={p.id} scope="col">
                    <img src={p.images[0]} alt="" width="200" height="250" />
                    <Link to={`/product/${p.slug}`}>{p.name}</Link>
                    <button className="link" onClick={() => toggleCompare(p.id)}>Remove</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr><th scope="row">Price</th>{items.map((p) => <td key={p.id}><Price product={p} /></td>)}</tr>
              <tr><th scope="row">Rating</th>{items.map((p) => <td key={p.id}>{p.rating ? <Rating value={p.rating} count={p.review_count} /> : 'Not rated'}</td>)}</tr>
              {keys.map((k) => <tr key={k}><th scope="row">{k}</th>{items.map((p) => <td key={p.id}>{p.specs[k] ?? '-'}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
