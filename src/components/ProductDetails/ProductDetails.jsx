import { useEffect, useState } from 'react';
import { Check, RotateCcw, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { Link } from 'react-router';
import { api, useSubmit } from '../../lib';
import { useStore } from '../../store';
import { CompareButton, Price, WishButton } from '../ProductCard';
import { Field, FormError, Rating, Stepper } from '../ui';
import './ProductDetails.css';

function StockAlert({ variant }) {
  const { user } = useStore();
  const [done, setDone] = useState(false);
  const { onSubmit, busy, error } = useSubmit(async ({ email }) => {
    await api('/stock-alerts', { method: 'POST', body: { email, variant_id: variant.id } });
    setDone(true);
  });
  if (done) return <p role="status" className="notice">We will email you when {variant.name} is back.</p>;
  return (
    <form className="inline-form" onSubmit={onSubmit}>
      <Field label="Email me when it is back" name="email" type="email" autoComplete="email" defaultValue={user?.email} required />
      <button className="btn" disabled={busy}>Notify me</button>
      <FormError>{error}</FormError>
    </form>
  );
}

export default function ProductDetails({ product }) {
  const { addToBag, money, config } = useStore();
  const [chosen, setChosen] = useState(() => product.variants.find((v) => v.stock > 0) ?? product.variants[0]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const available = chosen?.stock ?? 0;
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1800);
    return () => clearTimeout(t);
  }, [added]);
  return (
    <div className="product-details">
      <div>
        <Link className="product-category" to={`/shop?category=${product.category_slug}`}>{product.category}</Link>
        <h1 className="product-title">{product.name}</h1>
        <div className="product-price"><Price product={product} /></div>
        <Rating value={product.rating} count={product.review_count} />
      </div>
      <p className="product-description">{product.description}</p>

      {product.variants.length > 1 && (
        <fieldset className="option-group">
          <legend>Select size</legend>
          <Link className="link size-link" to="/size-guide">Size guide</Link>
          <div className="size-selector">
            {product.variants.map((v) => (
              <label key={v.id} className={`size-btn ${v.stock ? '' : 'out'}`}>
                <input type="radio" name="variant" checked={v.id === chosen.id} onChange={() => { setChosen(v); setQty(1); }} />
                {v.name}{!v.stock && <span className="sr-only"> (sold out)</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {available > 0 ? (
        <>
          <div className="product-actions">
            <Stepper value={qty} max={Math.min(10, available)} onChange={(n) => setQty(Math.max(1, n))} label="Quantity" />
            <button className="btn grow" onClick={() => { addToBag(chosen.id, qty); setAdded(true); }}>{added ? <Check className="pop" size={18} /> : <ShoppingBag size={18} />} {added ? 'Added' : 'Add to bag'}</button>
            <WishButton id={product.id} name={product.name} />
            <CompareButton id={product.id} name={product.name} />
          </div>
          {available <= 3 && <p className="low-stock">Only {available} left in this size</p>}
        </>
      ) : (
        chosen && <><p className="low-stock">Sold out in this size</p><StockAlert key={chosen.id} variant={chosen} /></>
      )}

      <ul className="product-benefits">
        <li><ShieldCheck size={20} /> Five-year international warranty</li>
        <li><Truck size={20} /> {config ? `Free standard shipping over ${money(config.settings.free_shipping_cents)}` : 'Tracked shipping'}</li>
        <li><RotateCcw size={20} /> 30-day returns</li>
      </ul>
    </div>
  );
}
