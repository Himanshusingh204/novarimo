import { Link } from 'react-router';
import { BagLines, Totals, useQuote } from '../components/BagLines';
import { Empty } from '../components/ui';
import { useTitle } from '../lib';
import { useStore } from '../store';

export default function Bag() {
  useTitle('Your bag');
  const { bag } = useStore();
  const quote = useQuote();
  const totals = quote.data ?? quote.stale;
  return (
    <div className="page container">
      <h1>Your bag</h1>
      {!bag.length ? (
        <Empty title="Your bag is empty">
          <p>Pieces you add will wait for you here.</p>
          <Link className="btn" to="/shop">Browse the shop</Link>
        </Empty>
      ) : (
        <div className="checkout-layout">
          <BagLines quote={quote} />
          <aside className="summary">
            <h2>Summary</h2>
            {totals && <Totals order={totals} />}
            <Link className="btn wide" to="/checkout">Checkout</Link>
            <p className="muted">Discount codes and express shipping are applied at checkout.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
