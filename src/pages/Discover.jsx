import { ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router';
import ProductCard, { CardSkeletons } from '../components/ProductCard';
import { Empty, ErrorNote, Loading } from '../components/ui';
import { formatDate, useApi, useTitle } from '../lib';
import { useStore } from '../store';
import { NotFound } from './Info';

export function Collections() {
  useTitle('Collections');
  const { config } = useStore();
  if (!config) return <Loading />;
  return (
    <div className="page container">
      <h1>Collections</h1>
      <div className="collections">
        {config.categories.map((c) => (
          <Link key={c.id} to={`/shop?category=${c.slug}`} className="collection reveal">
            <div className="zoom">{c.image && <img src={c.image} alt="" width="1400" height="1050" loading="lazy" />}</div>
            <h2>{c.name} <ArrowRight size={22} /></h2>
            <p className="muted">{c.count} {c.count === 1 ? 'piece' : 'pieces'}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function GiftRow({ title, query }) {
  const { data, error, reload } = useApi(`/products?stock=1&sort=price_desc&${query}`);
  if (data && !data.total) return null;
  return (
    <section className="section">
      <h2 className="section-title">{title}</h2>
      {error ? <ErrorNote error={error} retry={reload} /> : (
        <div className="grid">{data ? data.items.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />) : <CardSkeletons count={4} />}</div>
      )}
      {data?.total > 4 && <Link className="link-arrow" to={`/shop?${query}`}>See all {data.total} <ArrowRight size={16} /></Link>}
    </section>
  );
}

export function Gifts() {
  useTitle('Gift guide');
  const { money } = useStore();
  return (
    <div className="page container gifts">
      <h1>Gift guide</h1>
      <p className="lead">Pick a budget and we will do the rest. Add a handwritten note at checkout, and they have 30 days to change their mind.</p>
      <GiftRow title={`Under ${money(25000)}`} query="max=250" />
      <GiftRow title={`${money(25000)} to ${money(75000)}`} query="min=250&max=750" />
      <GiftRow title="For the big occasions" query="min=1500" />
    </div>
  );
}

const LOOKS = [
  ['/images/site/hero.jpg', 'After dark', 'A black dial, black leather and nothing that shines unless it moves.', 'midnight-field'],
  ['/images/site/eyewear.jpg', 'Out by four', 'Warm lenses for low sun and long lunches.', 'amber-sunglasses'],
  ['/images/products/layered-chain-1.jpg', 'Barely there', 'Two fine chains with an open collar.', 'layered-chain'],
  ['/images/products/regent-blue-1.jpg', 'Office hours', 'A blue dial that wakes up when you leave the building.', 'regent-blue'],
  ['/images/site/jewellery.jpg', 'One good pair', 'Hoops small enough for Monday, heavy enough for Saturday.', 'knot-hoops'],
];

export function Lookbook() {
  useTitle('Lookbook');
  return (
    <div className="page container">
      <h1>Lookbook</h1>
      <div className="looks">
        {LOOKS.map(([image, title, text, slug]) => (
          <Link key={slug} to={`/product/${slug}`} className="look reveal">
            <div className="zoom"><img src={image} alt="" loading="lazy" /></div>
            <h2>{title}</h2>
            <p className="muted">{text}</p>
            <span className="link-arrow">Shop the piece <ArrowRight size={16} /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function StoryCard({ post }) {
  return (
    <Link to={`/journal/${post.slug}`} className="story reveal">
      <div className="zoom">{post.image && <img src={post.image} alt="" loading="lazy" />}</div>
      <div>
        <h2>{post.title}</h2>
        <p className="muted">{post.excerpt}</p>
        <small className="muted">{formatDate(post.created_at)}</small>
      </div>
    </Link>
  );
}

export function Journal() {
  useTitle('Journal');
  const { data, error, reload } = useApi('/journal');
  return (
    <div className="page container">
      <h1>Journal</h1>
      {error ? <ErrorNote error={error} retry={reload} /> : !data ? <div className="skeleton" style={{ height: 420 }} /> : !data.length ? (
        <Empty title="No stories yet"><p>Check back soon.</p></Empty>
      ) : (
        <div className="stories">{data.map((p) => <StoryCard key={p.slug} post={p} />)}</div>
      )}
    </div>
  );
}

export function Story() {
  const { slug } = useParams();
  const { data: post, error, reload } = useApi(`/journal/${encodeURIComponent(slug)}`);
  useTitle(post?.title);
  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="page container"><ErrorNote error={error} retry={reload} /></div>;
  if (!post) return <Loading />;
  const blocks = post.body.split(/\n+/).filter((line) => line.trim());
  return (
    <article className="page container">
      <header className="story-head">
        <h1>{post.title}</h1>
        <p className="lead">{post.excerpt}</p>
        <p className="muted">{formatDate(post.created_at)}</p>
      </header>
      {post.image && <img className="story-image" src={post.image} alt="" />}
      <div className="narrow prose story-body">
        {blocks.map((b, i) => (b.startsWith('## ') ? <h2 key={i}>{b.slice(3)}</h2> : <p key={i}>{b}</p>))}
      </div>
      {post.more.length > 0 && (
        <section className="section">
          <h2 className="section-title">Keep reading</h2>
          <div className="stories">{post.more.map((p) => <StoryCard key={p.slug} post={p} />)}</div>
        </section>
      )}
    </article>
  );
}
