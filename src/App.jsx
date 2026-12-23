import { createBrowserRouter, Navigate, Outlet, ScrollRestoration, useLocation, useRouteError } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import BagDrawer from './components/BagDrawer';
import Footer from './components/Footer';
import Navbar from './components/Navbar/Navbar';
import { Loading } from './components/ui';
import Account, { AccountOrders, Addresses, Profile } from './pages/Account';
import { Forgot, Login, Register, Reset } from './pages/Auth';
import Checkout from './pages/Checkout';
import Compare from './pages/Compare';
import Home from './pages/Home';
import { About, Contact, Help, NotFound, Privacy, Terms } from './pages/Info';
import Order, { Track } from './pages/Order';
import Product from './pages/Product';
import Shop from './pages/Shop';
import Bag from './pages/Bag';
import Wishlist from './pages/Wishlist';
import { StoreProvider, useStore } from './store';

function Root() {
  return (
    <StoreProvider>
      <Outlet />
      <ScrollRestoration getKey={(l) => (l.pathname === '/shop' ? l.pathname + l.search : l.key)} />
    </StoreProvider>
  );
}

function Storefront() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Navbar />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <BagDrawer />
    </>
  );
}

function RequireUser({ roles }) {
  const { user } = useStore();
  const { pathname, search } = useLocation();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function Crash() {
  const error = useRouteError();
  console.error(error);
  return (
    <main className="page narrow">
      <h1>Something broke on this page</h1>
      <p className="lead">Reloading usually fixes it. Your bag is safe.</p>
      <a className="btn" href="/">Back to the shop</a>
    </main>
  );
}

const adminPage = (name) => async () => ({ Component: (await import('./admin/index.jsx'))[name] });

const router = createBrowserRouter([
  {
    Component: Root,
    ErrorBoundary: Crash,
    HydrateFallback: Loading,
    children: [
      {
        Component: Storefront,
        children: [
          { path: '/', Component: Home },
          { path: '/shop', Component: Shop },
          { path: '/product/:slug', Component: Product },
          { path: '/bag', Component: Bag },
          { path: '/checkout', Component: Checkout },
          { path: '/order/:number', Component: Order },
          { path: '/track', Component: Track },
          { path: '/compare', Component: Compare },
          { path: '/login', Component: Login },
          { path: '/register', Component: Register },
          { path: '/forgot', Component: Forgot },
          { path: '/reset', Component: Reset },
          { path: '/about', Component: About },
          { path: '/contact', Component: Contact },
          { path: '/help', Component: Help },
          { path: '/privacy', Component: Privacy },
          { path: '/terms', Component: Terms },
          {
            element: <RequireUser />,
            children: [
              { path: '/wishlist', Component: Wishlist },
              {
                path: '/account',
                Component: Account,
                children: [
                  { index: true, Component: AccountOrders },
                  { path: 'addresses', Component: Addresses },
                  { path: 'profile', Component: Profile },
                ],
              },
            ],
          },
          { path: '*', Component: NotFound },
        ],
      },
      {
        element: <RequireUser roles={['staff', 'admin']} />,
        children: [
          {
            path: '/admin',
            lazy: adminPage('AdminLayout'),
            children: [
              { index: true, lazy: adminPage('Dashboard') },
              { path: 'orders', lazy: adminPage('Orders') },
              { path: 'orders/:number', lazy: adminPage('OrderDetail') },
              { path: 'products', lazy: adminPage('Products') },
              { path: 'products/:id', lazy: adminPage('ProductEditor') },
              { path: 'categories', lazy: adminPage('Categories') },
              { path: 'reviews', lazy: adminPage('Reviews') },
              { path: 'messages', lazy: adminPage('Messages') },
              {
                element: <RequireUser roles={['admin']} />,
                children: [
                  { path: 'customers', lazy: adminPage('Customers') },
                  { path: 'coupons', lazy: adminPage('Coupons') },
                  { path: 'settings', lazy: adminPage('Settings') },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
