import { useState } from 'react';
import { Link } from 'react-router';
import { api, useSubmit } from '../lib';
import { useStore } from '../store';
import { Field, FormError } from './ui';

export default function Footer() {
  const { config } = useStore();
  const [joined, setJoined] = useState(false);
  const { onSubmit, busy, error } = useSubmit(async ({ email }) => {
    await api('/newsletter', { method: 'POST', body: { email } });
    setJoined(true);
  });
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-join">
          <h2>New pieces, before anyone else</h2>
          {joined ? (
            <p role="status">You are on the list.</p>
          ) : (
            <form onSubmit={onSubmit}>
              <Field label="Email address" name="email" type="email" autoComplete="email" required />
              <button className="btn" disabled={busy}>Join the list</button>
              <FormError>{error}</FormError>
            </form>
          )}
        </div>
        <nav aria-label="Shop">
          <h3>Shop</h3>
          {config?.categories.map((c) => <Link key={c.id} to={`/shop?category=${c.slug}`}>{c.name}</Link>)}
          <Link to="/collections">Collections</Link>
          <Link to="/shop?sort=newest">New in</Link>
          <Link to="/shop?sale=1">Sale</Link>
          <Link to="/gifts">Gift guide</Link>
          <Link to="/compare">Compare</Link>
        </nav>
        <nav aria-label="Help">
          <h3>Help</h3>
          <Link to="/track">Track an order</Link>
          <Link to="/help">Shipping and returns</Link>
          <Link to="/size-guide">Size guide</Link>
          <Link to="/care">Care and warranty</Link>
          <Link to="/contact">Contact</Link>
        </nav>
        <nav aria-label="Company">
          <h3>AURA</h3>
          <Link to="/about">Heritage</Link>
          <Link to="/lookbook">Lookbook</Link>
          <Link to="/journal">Journal</Link>
          <Link to="/accessibility">Accessibility</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
      </div>
      <p className="container footer-base">© {new Date().getFullYear()} AURA</p>
    </footer>
  );
}
