import { Heart, Scale } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useStore } from '../store';
import { Rating } from './ui';

export function WishButton({ id, name }) {
  const { user, wishlist, toggleWish } = useStore();
  const navigate = useNavigate();
  const saved = wishlist.includes(id);
  return (
    <button
      type="button"
      className={`icon-btn wish ${saved ? 'on' : ''}`}
      aria-pressed={saved}
      aria-label={`Save ${name} to wishlist`}
      onClick={() => (user ? toggleWish(id) : navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`))}
    >
      <Heart key={saved} className={saved ? 'pop' : undefined} size={18} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

export function CompareButton({ id, name }) {
  const { compare, toggleCompare } = useStore();
  const on = compare.includes(id);
  return (
    <button type="button" className={`icon-btn wish ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`Compare ${name}`} onClick={() => toggleCompare(id)}>
      <Scale key={on} className={on ? 'pop' : undefined} size={18} />
    </button>
  );
}

export function Price({ product }) {
  const { money } = useStore();
  const sale = product.compare_at_cents > product.price_cents;
  return (
    <span className="price">
      {sale && <span className="sr-only">Sale price </span>}
      {money(product.price_cents)}
      {sale && <s><span className="sr-only">was </span>{money(product.compare_at_cents)}</s>}
    </span>
  );
}

export default function ProductCard({ product }) {
  const [front, back] = product.images;
  return (
    <article className="card">
      <div className="card-media">
        <Link to={`/product/${product.slug}`} tabIndex={-1} aria-hidden="true">
          {front && <img src={front} alt="" width="960" height="1200" loading="lazy" />}
          {back && <img className="card-back" src={back} alt="" width="960" height="1200" loading="lazy" />}
        </Link>
        <div className="card-actions">
          <WishButton id={product.id} name={product.name} />
          <CompareButton id={product.id} name={product.name} />
        </div>
      </div>
      <h3><Link to={`/product/${product.slug}`}>{product.name}</Link></h3>
      <p className="card-meta">
        <Price product={product} />
        {product.stock === 0 && <span className="muted">Sold out</span>}
      </p>
      <Rating value={product.rating} count={product.review_count} />
    </article>
  );
}

export function CardSkeletons({ count = 8 }) {
  return Array.from({ length: count }, (_, i) => <div key={i} className="skeleton card-skeleton" />);
}
