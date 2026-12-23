import { ArrowRight, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router';
import ProductCard, { CardSkeletons } from '../components/ProductCard';
import { ErrorNote } from '../components/ui';
import { useApi, useTitle } from '../lib';
import { useStore } from '../store';

export default function Home() {
  useTitle();
  const { config, money } = useStore();
  const featured = useApi('/products?sort=featured&stock=1');
  const gifts = useApi('/products?max=300&sort=price_desc&stock=1');
  const flagship = featured.data?.items[0];
  return (
    <>
      <section className="hero">
        <img src="/images/site/hero.jpg" alt="Black field watch on a dark leather strap" width="2000" height="1250" fetchPriority="high" />
        <div className="container hero-copy">
          <h1>Time, well kept.</h1>
          <p>Watches, jewellery and leather goods chosen to last longer than the season they were made in.</p>
          <div className="row">
            <Link className="btn" to="/shop?category=watches">Shop watches</Link>
            <Link className="btn ghost" to="/shop">See everything</Link>
          </div>
        </div>
      </section>

      <section className="container section">
        <h2 className="section-title">Find your piece</h2>
        <div className="bento">
          {config?.categories.slice(0, 4).map((c) => (
            <Link key={c.id} to={`/shop?category=${c.slug}`} className="bento-cell reveal">
              {c.image && <img src={c.image} alt="" loading="lazy" />}
              <span>{c.name} <ArrowRight size={20} /></span>
            </Link>
          )) ?? <div className="skeleton bento-cell" />}
        </div>
      </section>

      <section className="section">
        <div className="container"><h2 className="section-title">The ones people ask about</h2></div>
        {featured.error ? (
          <div className="container"><ErrorNote error={featured.error} retry={featured.reload} /></div>
        ) : (
          <div className="rail" tabIndex={0} role="region" aria-label="Featured pieces">
            {featured.data ? featured.data.items.slice(1, 9).map((p) => <ProductCard key={p.id} product={p} />) : <CardSkeletons count={5} />}
          </div>
        )}
      </section>

      {flagship && (
        <section className="container section spotlight">
          <img className="reveal" src={flagship.images[1] ?? flagship.images[0]} alt={flagship.name} width="960" height="1200" loading="lazy" />
          <div className="reveal">
            <p className="eyebrow">In focus</p>
            <h2>{flagship.name}</h2>
            <p className="lead">From {money(flagship.price_cents)}</p>
            <dl className="spec-tiles">
              {Object.entries(flagship.specs).slice(0, 4).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <Link className="btn" to={`/product/${flagship.slug}`}>View the piece</Link>
          </div>
        </section>
      )}

      {gifts.data?.items.length > 0 && (
        <section className="container section">
          <h2 className="section-title">Gifts under {money(30000)}</h2>
          <div className="grid">{gifts.data.items.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}</div>
          <Link className="link-arrow" to="/shop?max=300">All gifts under {money(30000)} <ArrowRight size={16} /></Link>
        </section>
      )}

      <section className="promise">
        <div className="container promise-grid">
          <p className="promise-lead">Bought once. Looked after for years.</p>
          <ul>
            <li><ShieldCheck /><span><strong>Five-year warranty</strong>Repaired or replaced, wherever you live.</span></li>
            <li><RotateCcw /><span><strong>30-day returns</strong>Request one from your order page.</span></li>
            <li><Truck /><span><strong>Tracked delivery</strong>Follow every order without an account.</span></li>
          </ul>
        </div>
      </section>
    </>
  );
}
