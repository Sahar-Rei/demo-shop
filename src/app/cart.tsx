import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type Dispatch, type ReactNode } from 'react';
import { useAuth } from '../auth/context';
import { cartReducer, parseStoredCart, quoteCart, type CartAction, type Quote } from '../payments/cart';
import { useCatalog } from './catalog';

const STORAGE_KEY = 'shop:cart:v1';

const readCart = () => {
  try {
    return parseStoredCart(localStorage.getItem(STORAGE_KEY));
  } catch {
    return {};
  }
};

const CartContext = createContext<{
  lines: Readonly<Record<string, number>>;
  quote: Quote;
  dispatch: Dispatch<CartAction>;
} | null>(null);

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(cartReducer, undefined, readCart);
  const { byKey } = useCatalog();
  const { user } = useAuth();
  const previousUid = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage full or blocked: the cart lives for this tab only.
    }
  }, [lines]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) dispatch({ type: 'replace', lines: parseStoredCart(event.newValue) });
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  // Do not leave one account's cart behind on a shared computer.
  useEffect(() => {
    const uid = user?.uid ?? null;
    if (previousUid.current && previousUid.current !== uid) dispatch({ type: 'clear' });
    previousUid.current = uid;
  }, [user?.uid]);

  const value = useMemo(() => ({ lines, quote: quoteCart(lines, byKey), dispatch }), [lines, byKey]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
