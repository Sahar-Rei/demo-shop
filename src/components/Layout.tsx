import { LogIn, ShoppingCart, Store } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../app/cart';
import { useAuth } from '../auth/context';
import { CartDrawer } from './CartDrawer';
import { Skeleton } from './ui';

export function Layout({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const { quote } = useCart();
  const [cartOpen, setCartOpen] = useState(false);

  const links = [
    { to: '/', label: 'Store', show: true },
    { to: '/orders', label: 'Orders', show: true },
    { to: '/profile', label: 'Profile', show: true },
    { to: '/seller/products', label: 'My products', show: auth.canViewSellerArea },
    { to: '/admin', label: 'Admin', show: auth.isAdmin },
  ];

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:bg-white focus:p-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <Store className="size-5 text-brand-600" aria-hidden />
            Demo Shop
          </Link>
          <nav aria-label="Main" className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
            {links
              .filter((l) => l.show)
              .map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-sm whitespace-nowrap ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-stone-600 hover:bg-stone-100'}`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button className="btn relative" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${quote.count} items`}>
              <ShoppingCart className="size-4" aria-hidden />
              {quote.count > 0 && <span className="tabular-nums">{quote.count}</span>}
            </button>
            {auth.status === 'loading' && <Skeleton className="size-9 rounded-full" />}
            {auth.status === 'signed-out' && (
              <button className="btn btn-primary" onClick={auth.signIn} disabled={auth.signingIn}>
                <LogIn className="size-4" aria-hidden />
                Sign in
              </button>
            )}
            {auth.status === 'signed-in' && (
              <Link to="/profile" aria-label="Your profile">
                <Avatar src={auth.user?.photoURL} name={auth.user?.displayName} />
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6">
        {children}
      </main>
      {cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}
    </>
  );
}

export function Avatar({
  src,
  name,
  large = false,
}: {
  src: string | null | undefined;
  name: string | null | undefined;
  large?: boolean;
}) {
  const size = large ? 'size-16 text-xl' : 'size-9 text-sm';
  return src ? (
    <img src={src} alt="" referrerPolicy="no-referrer" className={`${size} rounded-full`} />
  ) : (
    <span className={`${size} grid place-items-center rounded-full bg-brand-100 font-semibold text-brand-700`}>
      {(name ?? '?').charAt(0).toUpperCase()}
    </span>
  );
}
