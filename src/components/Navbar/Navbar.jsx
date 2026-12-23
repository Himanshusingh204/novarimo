import { useDeferredValue, useState } from 'react';
import { Heart, LayoutDashboard, Menu, Search, ShoppingBag, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router';
import { useApi } from '../../lib';
import { useStore } from '../../store';
import { Dialog } from '../ui';
import { Price } from '../ProductCard';
import './Navbar.css';

function SearchPanel({ onClose }) {
  const [q, setQ] = useState('');
  const term = useDeferredValue(q.trim());
  const navigate = useNavigate();
  const { data, stale } = useApi(term.length > 1 ? `/products?q=${encodeURIComponent(term)}` : null);
  const results = term.length > 1 ? (data ?? stale) : null;
  return (
    <>
      <form
        role="search"
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault();
          navigate(`/shop?q=${encodeURIComponent(q.trim())}`);
          onClose();
        }}
      >
        <Search size={20} aria-hidden="true" />
        <input autoFocus type="text" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Watches, rings, wallets" aria-label="Search the shop" />
        <button className="btn small">Search</button>
      </form>
      {results && (
        <div className="search-results" aria-live="polite">
          {!results.total && <p className="muted">Nothing matches "{term}". Try a shorter word.</p>}
          {results.items.slice(0, 5).map((p) => (
            <Link key={p.id} to={`/product/${p.slug}`} onClick={onClose}>
              <img src={p.images[0]} alt="" width="48" height="60" />
              <span>{p.name}<small className="muted">{p.category}</small></span>
              <Price product={p} />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function Navbar() {
  const { config, user, bagCount, setBagOpen, wishlist } = useStore();
  const [panel, setPanel] = useState(null);
  const close = () => setPanel(null);
  const links = (
    <>
      <NavLink to="/shop" end className="nav-link" onClick={close}>Shop all</NavLink>
      {config?.categories.slice(0, 4).map((c) => (
        <Link key={c.id} to={`/shop?category=${c.slug}`} className="nav-link" onClick={close}>{c.name}</Link>
      ))}
      <NavLink to="/gifts" className="nav-link" onClick={close}>Gifts</NavLink>
      <NavLink to="/journal" className="nav-link" onClick={close}>Journal</NavLink>
    </>
  );
  return (
    <header className="site-header">
      {config?.settings.announcement && <p className="announcement">{config.settings.announcement}</p>}
      <nav className="navbar container" aria-label="Main">
        <button className="icon-btn mobile-menu-btn" onClick={() => setPanel('menu')} aria-label="Open menu"><Menu size={22} /></button>
        <Link to="/" className="brand-logo" aria-label="AURA home">AURA</Link>
        <div className="navbar-links">{links}</div>
        <div className="navbar-actions">
          {user && user.role !== 'customer' && (
            <Link to="/admin" className="icon-btn" aria-label="Store dashboard"><LayoutDashboard size={20} /></Link>
          )}
          <button className="icon-btn" onClick={() => setPanel('search')} aria-label="Search"><Search size={20} /></button>
          <Link to={user ? '/account' : '/login'} className="icon-btn" aria-label={user ? 'Your account' : 'Sign in'}><User size={20} /></Link>
          <Link to="/wishlist" className="icon-btn wish-link" aria-label={`Wishlist, ${wishlist.length} saved`}><Heart size={20} /></Link>
          <button className="icon-btn" onClick={() => setBagOpen(true)} aria-label={`Bag, ${bagCount} items`}>
            <ShoppingBag size={20} />
            {bagCount > 0 && <span className="cart-badge" key={bagCount}>{bagCount}</span>}
          </button>
        </div>
      </nav>
      <Dialog open={panel === 'search'} onClose={close} title="Search" className="top-sheet"><SearchPanel onClose={close} /></Dialog>
      <Dialog open={panel === 'menu'} onClose={close} title="Menu" className="drawer left">
        <div className="menu-links">
          {links}
          <Link to="/collections" className="nav-link" onClick={close}>Collections</Link>
          <Link to="/lookbook" className="nav-link" onClick={close}>Lookbook</Link>
          <Link to="/about" className="nav-link" onClick={close}>Heritage</Link>
          <Link to="/wishlist" className="nav-link" onClick={close}>Wishlist</Link>
          <Link to="/track" className="nav-link" onClick={close}>Track an order</Link>
          <Link to="/contact" className="nav-link" onClick={close}>Contact</Link>
        </div>
      </Dialog>
    </header>
  );
}
