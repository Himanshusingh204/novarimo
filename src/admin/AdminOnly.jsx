import { useState } from 'react';
import { Download } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, formatDate, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';
import { Head, List, toCents, useAction } from './shared';

export function Customers() {
  useTitle('People');
  const { money, user } = useStore();
  const act = useAction();
  return (
    <>
      <Head title="People"><a className="btn ghost small" href="/api/admin/export/subscribers.csv" download><Download size={16} /> Newsletter list</a></Head>
      <p className="muted admin-note">Staff can run orders, products, reviews and messages. Admins can also refund, manage people, coupons and settings.</p>
      <List
        path="/admin/users" searchLabel="Search by name or email" empty="No one found" columns={['Name', 'Joined', 'Orders', 'Spent', 'Role', 'Access']}
        row={(u, reload) => {
          const save = (patch, message) => act(`/admin/users/${u.id}`, { method: 'PATCH', body: { role: u.role, active: Boolean(u.active), ...patch } }, message, reload);
          return (
            <tr key={u.id} className={u.active ? '' : 'dim'}>
              <td><Link to={`/admin/customers/${u.id}`}>{u.name}</Link><small className="muted">{u.email}</small></td>
              <td>{formatDate(u.created_at)}</td>
              <td>{u.orders}</td>
              <td>{money(u.spent)}</td>
              <td>
                <select aria-label={`Role for ${u.name}`} value={u.role} disabled={u.id === user.id} onChange={(e) => save({ role: e.target.value }, 'Role updated')}>
                  <option value="customer">Customer</option><option value="staff">Staff</option><option value="admin">Admin</option>
                </select>
              </td>
              <td>{u.id === user.id ? 'You' : <button className="btn ghost small" onClick={() => save({ active: !u.active }, u.active ? 'Account disabled' : 'Account enabled')}>{u.active ? 'Disable' : 'Enable'}</button>}</td>
            </tr>
          );
        }}
      />
    </>
  );
}

export function Coupons() {
  useTitle('Coupons');
  const { money, notify } = useStore();
  const act = useAction();
  const [type, setType] = useState('percent');
  const { data, error, reload } = useApi('/admin/coupons');
  const add = useSubmit(async (f, form) => {
    await api('/admin/coupons', {
      method: 'POST',
      body: {
        code: f.code, type, value: type === 'percent' ? Number(f.value) : toCents(f.value), min_cents: toCents(f.min || 0),
        max_uses: f.max_uses ? Number(f.max_uses) : null, expires_on: f.expires_on,
      },
    });
    form.reset();
    notify('Coupon added');
    reload();
  });
  if (error) return <ErrorNote error={error} retry={reload} />;
  return (
    <>
      <Head title="Coupons" />
      <div className="admin-cols wide-left">
        <div className="table-wrap">
          <table>
            <thead><tr>{['Code', 'Discount', 'Minimum', 'Used', 'Expires', 'Status'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>
              {data?.map((c) => (
                <tr key={c.id} className={c.active ? '' : 'dim'}>
                  <td><strong>{c.code}</strong></td>
                  <td>{c.type === 'percent' ? `${c.value}%` : money(c.value)}</td>
                  <td>{c.min_cents ? money(c.min_cents) : 'None'}</td>
                  <td>{c.uses}{c.max_uses && ` of ${c.max_uses}`}</td>
                  <td>{c.expires_on ?? 'Never'}</td>
                  <td><button className="btn ghost small" onClick={() => act(`/admin/coupons/${c.id}`, { method: 'PATCH', body: { active: !c.active } }, null, reload)}>{c.active ? 'Turn off' : 'Turn on'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="panel stack" onSubmit={add.onSubmit}>
          <h2>New coupon</h2>
          <Field label="Code" name="code" pattern="[A-Za-z0-9_\-]+" maxLength={40} hint="Letters, numbers and hyphens." required />
          <Field label="Type" as="select" value={type} onChange={(e) => setType(e.target.value)}><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></Field>
          <Field key={type} label={type === 'percent' ? 'Percent off' : 'Amount off'} name="value" type="number" min={type === 'percent' ? 1 : 0.01} max={type === 'percent' ? 100 : undefined} step={type === 'percent' ? 1 : 0.01} required />
          <Field label="Minimum spend (optional)" name="min" type="number" min="0" step="0.01" />
          <Field label="Total uses allowed (optional)" name="max_uses" type="number" min="1" step="1" />
          <Field label="Last valid day (optional)" name="expires_on" type="date" />
          <FormError>{add.error}</FormError>
          <button className="btn" disabled={add.busy}>Add coupon</button>
        </form>
      </div>
    </>
  );
}

export function Settings() {
  useTitle('Settings');
  const { config, reloadConfig, notify } = useStore();
  const { onSubmit, busy, error } = useSubmit(async (f) => {
    await api('/admin/settings', {
      method: 'PUT',
      body: {
        announcement: f.announcement, currency: f.currency, tax_percent: Number(f.tax_percent),
        free_shipping_cents: toCents(f.free), standard_cents: toCents(f.standard), express_cents: toCents(f.express),
      },
    });
    notify('Settings saved');
    reloadConfig();
  });
  if (!config) return <Loading />;
  const s = config.settings;
  const amount = { type: 'number', min: 0, step: '0.01', required: true };
  return (
    <form onSubmit={onSubmit}>
      <Head title="Settings"><button className="btn small" disabled={busy}>Save settings</button></Head>
      <FormError>{error}</FormError>
      <div className="admin-cols">
        <section className="panel stack">
          <h2>Store</h2>
          <Field label="Announcement bar" name="announcement" defaultValue={s.announcement} maxLength={200} hint="Leave empty to hide it." />
          <Field label="Currency" name="currency" as="select" defaultValue={s.currency} hint="Changes the symbol only. Prices are not converted.">
            {['USD', 'EUR', 'GBP', 'INR'].map((c) => <option key={c}>{c}</option>)}
          </Field>
          <Field label="Tax added at checkout (%)" name="tax_percent" defaultValue={s.tax_percent} {...amount} max={100} />
          <p className="muted">Card payments are {config.card_payments ? 'on' : 'off. Add your Stripe keys to the server environment to turn them on'}.</p>
        </section>
        <section className="panel stack">
          <h2>Shipping</h2>
          <Field label="Standard" name="standard" defaultValue={s.standard_cents / 100} {...amount} />
          <Field label="Free standard shipping from" name="free" defaultValue={s.free_shipping_cents / 100} {...amount} />
          <Field label="Express" name="express" defaultValue={s.express_cents / 100} {...amount} />
        </section>
      </div>
    </form>
  );
}
