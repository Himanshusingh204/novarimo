import { Boxes, Inbox, Newspaper, Warehouse, LayoutDashboard, LogOut, Package, Settings, Star, Store, Tag, Users, FolderTree } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useStore } from '../store';

export default function Layout() {
  const { user, signOut, notify } = useStore();
  const navigate = useNavigate();
  const link = (to, Icon, label) => <NavLink to={to} end={to === '/admin'}><Icon size={18} /> {label}</NavLink>;
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/admin" className="brand-logo">AURA</Link>
        <nav aria-label="Dashboard">
          {link('/admin', LayoutDashboard, 'Overview')}
          {link('/admin/orders', Package, 'Orders')}
          {link('/admin/products', Boxes, 'Products')}
          {link('/admin/inventory', Warehouse, 'Inventory')}
          {link('/admin/categories', FolderTree, 'Categories')}
          {link('/admin/journal', Newspaper, 'Journal')}
          {link('/admin/reviews', Star, 'Reviews')}
          {link('/admin/messages', Inbox, 'Messages')}
          {user.role === 'admin' && (
            <>
              {link('/admin/customers', Users, 'People')}
              {link('/admin/coupons', Tag, 'Coupons')}
              {link('/admin/settings', Settings, 'Settings')}
            </>
          )}
        </nav>
        <div className="admin-me">
          <p>{user.name}<small className="muted">{user.role}</small></p>
          <Link to="/"><Store size={18} /> View store</Link>
          <button onClick={() => { navigate('/'); signOut().catch((e) => notify(e.message)); }}><LogOut size={18} /> Sign out</button>
        </div>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}
