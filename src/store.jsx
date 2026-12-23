import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, formatMoney, useApi, useSaved } from './lib';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

const MAX_QTY = 10;
const isLine = (l) => Number.isInteger(l?.variant_id) && Number.isInteger(l?.qty) && l.qty > 0 && l.qty <= MAX_QTY;

export function StoreProvider({ children }) {
  const config = useApi('/config');
  const [user, setUser] = useState();
  const [savedBag, setBag] = useSaved('aura.bag', []);
  const [compare, setCompare] = useSaved('aura.compare', []);
  const [wishlist, setWishlist] = useState([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const bag = Array.isArray(savedBag) ? savedBag.filter(isLine) : [];

  const notify = useCallback((message) => setToast({ message, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    api('/auth/me').then((r) => setUser(r.user), () => setUser(null));
  }, []);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let live = true;
    api('/account/wishlist').then((items) => live && setWishlist(items.map((p) => p.id)), () => {});
    return () => {
      live = false;
    };
  }, [userId]);

  const currency = config.stale?.settings.currency ?? 'USD';
  const value = {
    config: config.stale,
    configError: config.error,
    reloadConfig: config.reload,
    money: (cents, c = currency) => formatMoney(cents, c),
    user,
    setUser,
    signOut: async () => {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
      setWishlist([]);
    },
    bag,
    bagCount: bag.reduce((n, l) => n + l.qty, 0),
    bagOpen,
    setBagOpen,
    addToBag: (variant_id, qty = 1) => {
      const line = bag.find((l) => l.variant_id === variant_id);
      setBag(
        line
          ? bag.map((l) => (l === line ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l))
          : [...bag, { variant_id, qty }],
      );
      setBagOpen(true);
    },
    setQty: (variant_id, qty) =>
      setBag(qty < 1 ? bag.filter((l) => l.variant_id !== variant_id) : bag.map((l) => (l.variant_id === variant_id ? { ...l, qty: Math.min(MAX_QTY, qty) } : l))),
    clearBag: () => setBag([]),
    wishlist: user ? wishlist : [],
    toggleWish: async (id) => {
      const had = wishlist.includes(id);
      setWishlist((w) => (had ? w.filter((x) => x !== id) : [...w, id]));
      try {
        await api(`/account/wishlist/${id}`, { method: had ? 'DELETE' : 'PUT' });
        notify(had ? 'Removed from wishlist' : 'Saved to wishlist');
      } catch (err) {
        setWishlist((w) => (had ? [...w, id] : w.filter((x) => x !== id)));
        notify(err.message);
      }
    },
    compare,
    toggleCompare: (id) => {
      if (compare.includes(id)) setCompare(compare.filter((x) => x !== id));
      else if (compare.length >= 4) notify('You can compare up to four pieces');
      else {
        setCompare([...compare, id]);
        notify('Added to compare');
      }
    },
    notify,
  };
  return (
    <StoreContext value={value}>
      {children}
      <div className="toast-region" role="status">
        {toast && <p className="toast" key={toast.id}>{toast.message}</p>}
      </div>
    </StoreContext>
  );
}
