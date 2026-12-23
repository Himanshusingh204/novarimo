import { Link } from 'react-router';
import ProductCard, { CardSkeletons } from '../components/ProductCard';
import { Empty, ErrorNote } from '../components/ui';
import { useApi, useTitle } from '../lib';
import { useStore } from '../store';

export default function Wishlist() {
  useTitle('Wishlist');
  const { wishlist } = useStore();
  const { data, error, reload } = useApi('/account/wishlist');
  const items = data?.filter((p) => wishlist.includes(p.id));
  return (
    <div className="page container">
      <h1>Wishlist</h1>
      {error ? <ErrorNote error={error} retry={reload} /> : items?.length === 0 ? (
        <Empty title="Nothing saved yet"><p>Tap the heart on any piece to keep it here.</p><Link className="btn" to="/shop">Browse the shop</Link></Empty>
      ) : (
        <div className="grid">{items ? items.map((p) => <ProductCard key={p.id} product={p} />) : <CardSkeletons count={4} />}</div>
      )}
    </div>
  );
}
