import { Link } from 'react-router';
import { useStore } from '../store';
import { BagLines, useQuote } from './BagLines';
import { Dialog, Empty } from './ui';

export default function BagDrawer() {
  const { bag, bagCount, bagOpen, setBagOpen, money, config } = useStore();
  const quote = useQuote();
  const close = () => setBagOpen(false);
  const q = quote.data ?? quote.stale;
  const missing = q && config ? config.settings.free_shipping_cents - q.subtotal_cents : 0;
  return (
    <Dialog open={bagOpen} onClose={close} title={`Your bag (${bagCount})`} className="drawer">
      {!bag.length ? (
        <Empty title="Your bag is empty">
          <p>Pieces you add will wait for you here.</p>
          <Link className="btn" to="/shop" onClick={close}>Browse the shop</Link>
        </Empty>
      ) : (
        <>
          <div className="drawer-scroll">
            <BagLines quote={quote} onNavigate={close} />
          </div>
          <footer className="drawer-foot">
            {q && <p className="drawer-total"><span>Subtotal</span><span>{money(q.subtotal_cents)}</span></p>}
            {missing > 0 && <p className="muted">Add {money(missing)} more for free standard shipping.</p>}
            <Link className="btn wide" to="/checkout" onClick={close}>Checkout</Link>
            <Link className="link center" to="/bag" onClick={close}>View bag</Link>
          </footer>
        </>
      )}
    </Dialog>
  );
}
