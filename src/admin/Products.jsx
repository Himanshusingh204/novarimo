import { useState } from 'react';
import { ArrowLeft, Plus, Trash2, Upload } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';
import { Head, List, toCents, uploadImage } from './shared';

export default function Products() {
  useTitle('Products');
  const { money } = useStore();
  return (
    <>
      <Head title="Products"><Link className="btn small" to="/admin/products/new"><Plus size={16} /> Add product</Link></Head>
      <List
        path="/admin/products" searchLabel="Search by name or SKU" empty="No products found" columns={['', 'Name', 'Category', 'Price', 'Stock', 'Visibility']}
        row={(p) => (
          <tr key={p.id}>
            <td>{p.images[0] && <img src={p.images[0]} alt="" width="40" height="50" />}</td>
            <td><Link to={`/admin/products/${p.id}`}>{p.name}</Link></td>
            <td>{p.category}</td>
            <td>{money(p.price_cents)}</td>
            <td className={p.stock ? '' : 'down'}>{p.stock || 'Sold out'}</td>
            <td>{p.active ? (p.featured ? 'Featured' : 'Live') : 'Hidden'}</td>
          </tr>
        )}
      />
    </>
  );
}

const BLANK = { name: '', slug: '', description: '', images: [], specs: {}, active: 1, featured: 0, variants: [{ name: 'One size', sku: '', stock: 0 }] };

export function ProductEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const { data, error, reload } = useApi(isNew ? null : `/admin/products/${id}`);
  const { config } = useStore();
  useTitle(isNew ? 'New product' : (data?.name ?? 'Product'));
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!config || (!isNew && !data)) return <Loading />;
  return <Editor key={id} id={id} isNew={isNew} product={data ?? BLANK} reload={reload} />;
}

let nextKey = 0;
const withKey = (row) => ({ ...row, key: nextKey++ });

function Editor({ id, isNew, product, reload }) {
  const { config, reloadConfig, notify } = useStore();
  const navigate = useNavigate();
  const [images, setImages] = useState(product.images);
  const [variants, setVariants] = useState(() => product.variants.map(withKey));
  const [specs, setSpecs] = useState(() => Object.entries(product.specs).map(([name, value]) => withKey({ name, value })));
  const [uploading, setUploading] = useState(false);
  const change = (set) => (key, patch) => set((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (set) => (key) => set((rows) => rows.filter((r) => r.key !== key));

  const { onSubmit, busy, error } = useSubmit(async (f) => {
    const body = {
      name: f.name, slug: f.slug, description: f.description, category_id: Number(f.category_id),
      price_cents: toCents(f.price), compare_at_cents: f.compare ? toCents(f.compare) : null,
      featured: f.featured === 'on', active: f.active === 'on', images,
      specs: Object.fromEntries(specs.filter((s) => s.name.trim()).map((s) => [s.name, s.value])),
      variants: variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, stock: Number(v.stock) })),
    };
    const saved = await api(`/admin/products${isNew ? '' : `/${id}`}`, { method: isNew ? 'POST' : 'PUT', body });
    notify('Product saved');
    reloadConfig();
    if (isNew) navigate(`/admin/products/${saved.id}`, { replace: true });
    else {
      // Pick up ids for options added in this save, so saving again updates them.
      const fresh = await api(`/admin/products/${id}`);
      setVariants(fresh.variants.map(withKey));
      reload();
    }
  });
  const upload = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    setUploading(true);
    try {
      for (const file of files) {
        const url = await uploadImage(file);
        setImages((list) => [...list, url]);
      }
    } catch (err) {
      notify(err.message);
    }
    setUploading(false);
  };

  return (
    <form onSubmit={onSubmit}>
      <Link className="link back" to="/admin/products"><ArrowLeft size={16} /> Products</Link>
      <Head title={isNew ? 'New product' : product.name}>
        {!isNew && product.active === 1 && <Link className="btn ghost small" to={`/product/${product.slug}`}>View in store</Link>}
        <button className="btn small" disabled={busy || uploading}>{busy ? 'Saving' : 'Save product'}</button>
      </Head>
      <FormError>{error}</FormError>
      <div className="admin-cols wide-left">
        <div>
          <section className="panel stack">
            <Field label="Name" name="name" defaultValue={product.name} required />
            <Field label="Description" name="description" as="textarea" rows={5} defaultValue={product.description} required />
          </section>
          <section className="panel">
            <h2>Photos</h2>
            <p className="muted">The first photo is the cover. The second shows on hover.</p>
            <div className="photo-grid">
              {images.map((src, i) => (
                <div key={src}>
                  <img src={src} alt={`Photo ${i + 1}`} />
                  <div className="row">
                    {i > 0 && <button type="button" className="link" onClick={() => setImages([src, ...images.filter((s) => s !== src)])}>Make cover</button>}
                    <button type="button" className="link" onClick={() => setImages(images.filter((s) => s !== src))}>Remove</button>
                  </div>
                </div>
              ))}
              <label className="upload">
                <Upload size={20} />{uploading ? 'Uploading' : 'Add photos'}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={upload} disabled={uploading} />
              </label>
            </div>
          </section>
          <section className="panel">
            <h2>Options and stock</h2>
            {variants.map((v) => (
              <div className="edit-row three" key={v.key}>
                <Field label="Option" value={v.name} onChange={(e) => change(setVariants)(v.key, { name: e.target.value })} required />
                <Field label="SKU" value={v.sku} onChange={(e) => change(setVariants)(v.key, { sku: e.target.value })} required />
                <Field label="Stock" type="number" min="0" step="1" value={v.stock} onChange={(e) => change(setVariants)(v.key, { stock: e.target.value })} required />
                <button type="button" className="icon-btn" disabled={variants.length === 1} onClick={() => remove(setVariants)(v.key)} aria-label={`Remove option ${v.name}`}><Trash2 size={18} /></button>
              </div>
            ))}
            <button type="button" className="btn ghost small" onClick={() => setVariants([...variants, withKey({ name: '', sku: '', stock: 0 })])}><Plus size={16} /> Add option</button>
          </section>
          <section className="panel">
            <h2>Details</h2>
            {specs.map((s) => (
              <div className="edit-row" key={s.key}>
                <Field label="Name" value={s.name} onChange={(e) => change(setSpecs)(s.key, { name: e.target.value })} required />
                <Field label="Value" value={s.value} onChange={(e) => change(setSpecs)(s.key, { value: e.target.value })} required />
                <button type="button" className="icon-btn" onClick={() => remove(setSpecs)(s.key)} aria-label={`Remove detail ${s.name}`}><Trash2 size={18} /></button>
              </div>
            ))}
            <button type="button" className="btn ghost small" onClick={() => setSpecs([...specs, withKey({ name: '', value: '' })])}><Plus size={16} /> Add detail</button>
          </section>
        </div>
        <div>
          <section className="panel stack">
            <Field label="Category" name="category_id" as="select" defaultValue={product.category_id}>
              {config.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Field>
            <Field label={`Price (${config.settings.currency})`} name="price" type="number" min="0.01" step="0.01" defaultValue={product.price_cents && product.price_cents / 100} required />
            <Field label="Compare-at price (optional)" name="compare" type="number" min="0" step="0.01" defaultValue={product.compare_at_cents ? product.compare_at_cents / 100 : ''} hint="Set higher than the price to show a sale." />
            <Field label="URL name" name="slug" defaultValue={product.slug} hint="Leave empty to use the product name." />
            <label className="check"><input type="checkbox" name="active" defaultChecked={Boolean(product.active)} />Visible in store</label>
            <label className="check"><input type="checkbox" name="featured" defaultChecked={Boolean(product.featured)} />Featured on the home page</label>
          </section>
        </div>
      </div>
    </form>
  );
}
