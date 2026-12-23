import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import AddressFields, { AddressText, pickAddress } from '../components/AddressFields';
import { Empty, ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, formatDate, STATUS, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';

export default function Account() {
  useTitle('Your account');
  const { user, signOut, notify } = useStore();
  const navigate = useNavigate();
  return (
    <div className="page container">
      <h1>Hello, {user.name.split(' ')[0]}</h1>
      <nav className="tabs" aria-label="Account">
        <NavLink to="/account" end>Orders</NavLink>
        <NavLink to="/account/addresses">Addresses</NavLink>
        <NavLink to="/account/profile">Profile</NavLink>
        <Link to="/wishlist">Wishlist</Link>
        <button onClick={() => signOut().then(() => navigate('/'), (e) => notify(e.message))}>Sign out</button>
      </nav>
      <Outlet />
    </div>
  );
}

export function AccountOrders() {
  const { money } = useStore();
  const { data, error, reload } = useApi('/account/orders');
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Loading />;
  if (!data.length) return <Empty title="No orders yet"><p>When you buy something, you can follow it here.</p><Link className="btn" to="/shop">Browse the shop</Link></Empty>;
  return (
    <ul className="order-list">
      {data.map((o) => (
        <li key={o.number}>
          <Link to={`/order/${o.number}`}>
            <img src={o.image} alt="" width="64" height="80" />
            <span><strong>{o.number}</strong><small className="muted">{formatDate(o.created_at)}, {o.item_count} {o.item_count === 1 ? 'item' : 'items'}</small></span>
            <span className={`status ${o.status}`}>{STATUS[o.status]}</span>
            <span>{money(o.total_cents, o.currency)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Addresses() {
  const { notify } = useStore();
  const { data, error, reload } = useApi('/account/addresses');
  const add = useSubmit(async (f, form) => {
    await api('/account/addresses', { method: 'POST', body: pickAddress(f) });
    form.reset();
    reload();
  });
  if (error) return <ErrorNote error={error} retry={reload} />;
  return (
    <div className="split">
      <section>
        <h2>Saved addresses</h2>
        {data?.length === 0 && <p className="muted">None saved yet.</p>}
        <div className="address-list">
          {data?.map((a) => (
            <div key={a.id}>
              <AddressText a={a} />
              <button className="link" onClick={() => api(`/account/addresses/${a.id}`, { method: 'DELETE' }).then(reload, (e) => notify(e.message))}>Remove</button>
            </div>
          ))}
        </div>
      </section>
      <form className="stack" onSubmit={add.onSubmit}>
        <h2>Add an address</h2>
        <AddressFields />
        <FormError>{add.error}</FormError>
        <button className="btn" disabled={add.busy}>Save address</button>
      </form>
    </div>
  );
}

export function Profile() {
  const { user, setUser, notify } = useStore();
  const profile = useSubmit(async (f) => {
    setUser((await api('/account/profile', { method: 'PATCH', body: f })).user);
    notify('Profile saved');
  });
  const password = useSubmit(async (f, form) => {
    await api('/account/password', { method: 'POST', body: f });
    form.reset();
    notify('Password changed. Other devices were signed out.');
  });
  return (
    <div className="split">
      <form className="stack" onSubmit={profile.onSubmit}>
        <h2>Profile</h2>
        <Field label="Name" name="name" defaultValue={user.name} autoComplete="name" maxLength={100} required />
        <Field label="Email" value={user.email} readOnly />
        <FormError>{profile.error}</FormError>
        <button className="btn" disabled={profile.busy}>Save profile</button>
      </form>
      <form className="stack" onSubmit={password.onSubmit}>
        <h2>Password</h2>
        <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters." required />
        <FormError>{password.error}</FormError>
        <button className="btn" disabled={password.busy}>Change password</button>
      </form>
    </div>
  );
}
