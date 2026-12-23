import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import ProductCard from '../components/ProductCard';
import ProductDetails from '../components/ProductDetails/ProductDetails';
import ProductGallery from '../components/ProductGallery/ProductGallery';
import { Dialog, ErrorNote, Field, FormError, Loading, Rating } from '../components/ui';
import { api, formatDate, useApi, useSaved, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';
import { NotFound } from './Info';

function ReviewForm({ product, onDone }) {
  const { notify } = useStore();
  const { onSubmit, busy, error } = useSubmit(async (f) => {
    await api('/account/reviews', { method: 'POST', body: { ...f, rating: Number(f.rating), product_id: product.id } });
    notify('Thank you. Your review will appear once approved.');
    onDone();
  });
  return (
    <form className="stack" onSubmit={onSubmit}>
      <Field label="Rating" name="rating" as="select" defaultValue="5">
        <option value="5">5, excellent</option><option value="4">4, good</option><option value="3">3, fine</option><option value="2">2, poor</option><option value="1">1, bad</option>
      </Field>
      <Field label="Title" name="title" maxLength={100} required />
      <Field label="Review" name="body" as="textarea" rows={5} maxLength={2000} required />
      <FormError>{error}</FormError>
      <button className="btn" disabled={busy}>Send review</button>
    </form>
  );
}

function RecentlyViewed({ currentId }) {
  const [ids, setIds] = useSaved('aura.recent', []);
  // Snapshot at mount, so this visit does not reorder the row while it is on screen.
  const [shown] = useState(() => (Array.isArray(ids) ? ids : []).filter((id) => id !== currentId).slice(0, 4));
  useEffect(() => {
    setIds((prev) => [currentId, ...(Array.isArray(prev) ? prev : []).filter((id) => id !== currentId)].slice(0, 8));
  }, [currentId, setIds]);
  const { data } = useApi(shown.length ? `/products?ids=${shown.join(',')}` : null);
  if (!data?.items.length) return null;
  return (
    <section className="section">
      <h2 className="section-title">Recently viewed</h2>
      <div className="grid">{data.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
    </section>
  );
}

export default function Product() {
  const { slug } = useParams();
  const { user } = useStore();
  const { data: p, error, reload } = useApi(`/products/${encodeURIComponent(slug)}`);
  const [writing, setWriting] = useState(false);
  useTitle(p?.name);
  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="page container"><ErrorNote error={error} retry={reload} /></div>;
  if (!p) return <Loading />;

  return (
    <div className="page container" key={p.id}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/shop">Shop</Link><span aria-hidden="true">/</span>
        <Link to={`/shop?category=${p.category_slug}`}>{p.category}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{p.name}</span>
      </nav>
      <div className="product-layout">
        <ProductGallery images={p.images} name={p.name} />
        <div className="details-section"><ProductDetails product={p} /></div>
      </div>

      {Object.keys(p.specs).length > 0 && (
        <section className="section">
          <h2 className="section-title">Details</h2>
          <dl className="spec-tiles wide">
            {Object.entries(p.specs).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </section>
      )}

      <section className="section" id="reviews">
        <div className="reviews-head">
          <h2 className="section-title">Reviews</h2>
          {user ? <button className="btn ghost small" onClick={() => setWriting(true)}>Write a review</button> : <Link className="link" to={`/login?next=/product/${p.slug}`}>Sign in to write a review</Link>}
        </div>
        {p.reviews.length ? (
          <div className="reviews">
            {p.reviews.map((r) => (
              <article key={r.id}>
                <Rating value={r.rating} />
                <h3>{r.title}</h3>
                <p>{r.body}</p>
                <footer className="muted">{r.author}, {formatDate(r.created_at)}</footer>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted">No reviews yet. Only people who have bought this piece can leave one.</p>
        )}
      </section>

      {p.related.length > 0 && (
        <section className="section">
          <h2 className="section-title">You may also like</h2>
          <div className="grid">{p.related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}
      <RecentlyViewed currentId={p.id} />

      <Dialog open={writing} onClose={() => setWriting(false)} title={`Review ${p.name}`}>
        <ReviewForm product={p} onDone={() => setWriting(false)} />
      </Dialog>
      <ProductJsonLd p={p} />
    </div>
  );
}

function ProductJsonLd({ p }) {
  const { config } = useStore();
  if (!config) return null;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: p.description,
    image: p.images.map((i) => new URL(i, location.origin).href),
    offers: {
      '@type': 'Offer',
      price: (p.price_cents / 100).toFixed(2),
      priceCurrency: config.settings.currency,
      availability: `https://schema.org/${p.stock ? 'InStock' : 'OutOfStock'}`,
    },
    ...(p.review_count && { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.review_count } }),
  };
  // Escaping "<" keeps product text from closing the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', '\\u003c') }} />;
}
