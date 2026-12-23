import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useSearchParams } from 'react-router';
import ProductCard, { CardSkeletons } from '../components/ProductCard';
import { Dialog, Empty, ErrorNote, Field, Pager } from '../components/ui';
import { useApi, useTitle } from '../lib';
import { useStore } from '../store';

function Filters({ params, update }) {
  const { config } = useStore();
  const chosen = (params.get('category') ?? '').split(',').filter(Boolean);
  const toggle = (slug) => update({ category: (chosen.includes(slug) ? chosen.filter((s) => s !== slug) : [...chosen, slug]).join(',') });
  return (
    <div className="filters">
      <fieldset>
        <legend>Category</legend>
        {config?.categories.map((c) => (
          <label key={c.id} className="check">
            <input type="checkbox" checked={chosen.includes(c.slug)} onChange={() => toggle(c.slug)} />
            {c.name} <span className="muted">{c.count}</span>
          </label>
        ))}
      </fieldset>
      <form
        key={`${params.get('min')}-${params.get('max')}`}
        onSubmit={(e) => {
          e.preventDefault();
          update(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <fieldset>
          <legend>Price</legend>
          <div className="price-range">
            <Field label="From" name="min" type="number" min="0" defaultValue={params.get('min') ?? ''} />
            <Field label="To" name="max" type="number" min="0" defaultValue={params.get('max') ?? ''} />
          </div>
          <button className="btn ghost small">Apply price</button>
        </fieldset>
      </form>
      <fieldset>
        <legend>Availability</legend>
        <label className="check"><input type="checkbox" checked={params.get('stock') === '1'} onChange={(e) => update({ stock: e.target.checked ? '1' : '' })} />In stock</label>
        <label className="check"><input type="checkbox" checked={params.get('sale') === '1'} onChange={(e) => update({ sale: e.target.checked ? '1' : '' })} />On sale</label>
      </fieldset>
    </div>
  );
}

export default function Shop() {
  const { config } = useStore();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const { data, stale, error, loading, reload } = useApi(`/products?${params}`);
  const list = data ?? stale;

  const update = (changes) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
    setParams(next);
  };
  const categories = config?.categories.filter((c) => (params.get('category') ?? '').split(',').includes(c.slug)) ?? [];
  const q = params.get('q');
  const title = q ? `Results for "${q}"` : categories.length === 1 ? categories[0].name : params.get('sale') === '1' ? 'Sale' : 'Shop all';
  useTitle(title);
  const filtered = ['q', 'category', 'min', 'max', 'stock', 'sale'].some((k) => params.get(k));

  return (
    <div className="page container">
      <h1>{title}</h1>
      <div className="shop-bar">
        <p className="muted" aria-live="polite">{data ? `${data.total} ${data.total === 1 ? 'piece' : 'pieces'}` : 'Loading'}</p>
        <button className="btn ghost small filter-btn" onClick={() => setOpen(true)}><SlidersHorizontal size={16} /> Filters</button>
        {filtered && <button className="link" onClick={() => setParams({})}>Clear all</button>}
        <label className="sort">
          <span>Sort by</span>
          <select value={params.get('sort') ?? 'featured'} onChange={(e) => update({ sort: e.target.value })}>
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price, low to high</option>
            <option value="price_desc">Price, high to low</option>
            <option value="rating">Top rated</option>
          </select>
        </label>
      </div>
      <div className="shop-layout">
        <aside aria-label="Filters"><Filters params={params} update={update} /></aside>
        <div>
          {error ? (
            <ErrorNote error={error} retry={reload} />
          ) : list && !list.total ? (
            <Empty title="Nothing matches those filters">
              <p>Try widening the price range or removing a category.</p>
              <button className="btn" onClick={() => setParams({})}>Clear all</button>
            </Empty>
          ) : (
            <div className={`grid shop-grid ${loading && list ? 'dim' : ''}`}>
              {list ? list.items.map((p) => <ProductCard key={p.id} product={p} />) : <CardSkeletons />}
            </div>
          )}
          {data && (
            <Pager
              page={data.page}
              pages={data.pages}
              onPage={(n) => {
                const next = new URLSearchParams(params);
                next.set('page', n);
                setParams(next);
              }}
            />
          )}
        </div>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Filters" className="drawer">
        <div className="drawer-scroll"><Filters params={params} update={update} /></div>
        <footer className="drawer-foot"><button className="btn wide" onClick={() => setOpen(false)}>Show {data?.total ?? ''} pieces</button></footer>
      </Dialog>
    </div>
  );
}
