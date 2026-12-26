import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../api/types';
import { ADMIN_EMAIL } from '../rbac/constants';
import { permissionsFor } from '../rbac/roles';
import { cartReducer, parseStoredCart, quoteCart } from './cart';
import { clearOrderId, fingerprint, getOrderId } from './idempotency';

const product = (over: Partial<CatalogProduct> = {}): CatalogProduct => ({
  key: 'a',
  title: 'A',
  description: '',
  category: 'x',
  priceCents: 1000,
  stock: 2,
  imageUrl: 'https://x.test/a.png',
  source: 'api',
  overridden: false,
  hidden: false,
  ...over,
});

const memoryStore = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

describe('cart', () => {
  it('never exceeds stock', () => {
    let lines = cartReducer({}, { type: 'add', key: 'a', max: 2 });
    lines = cartReducer(lines, { type: 'add', key: 'a', max: 2 });
    expect(cartReducer(lines, { type: 'add', key: 'a', max: 2 })).toEqual({ a: 2 });
    expect(cartReducer({}, { type: 'add', key: 'a', max: 0 })).toEqual({});
  });

  it('removes only what was bought', () => {
    expect(cartReducer({ a: 3, b: 1 }, { type: 'consume', items: [{ productKey: 'a', qty: 2 }, { productKey: 'b', qty: 1 }] })).toEqual({ a: 1 });
  });

  it('discards corrupted storage', () => {
    expect(parseStoredCart('{"a":-4}')).toEqual({});
    expect(parseStoredCart('not json')).toEqual({});
  });

  it('prices from the live catalog and flags problems', () => {
    const quote = quoteCart({ a: 2 }, new Map([['a', product()]]));
    expect(quote).toMatchObject({ subtotalCents: 2000, shippingCents: 599, totalCents: 2599, isValid: true });
    expect(quoteCart({ a: 3 }, new Map([['a', product()]])).isValid).toBe(false);
    expect(quoteCart({ a: 1 }, new Map([['a', product({ hidden: true })]])).items[0]?.problem).toBe('unavailable');
    expect(quoteCart({ a: 5 }, new Map([['a', product({ stock: 9 })]])).shippingCents).toBe(0);
  });
});

describe('idempotency', () => {
  const items = [{ productKey: 'a', qty: 1, unitPriceCents: 1000 }];

  it('reuses the order ID until the cart changes or succeeds', () => {
    const store = memoryStore();
    const first = getOrderId('u1', fingerprint(items), store);
    expect(getOrderId('u1', fingerprint(items), store)).toBe(first);
    expect(first).toMatch(/^u1_[A-Za-z0-9-]{16,64}$/);
    expect(getOrderId('u1', fingerprint([{ ...items[0]!, qty: 2 }]), store)).not.toBe(first);
    clearOrderId('u1', store);
    expect(getOrderId('u1', fingerprint(items), store)).not.toBe(first);
  });
});

describe('rbac', () => {
  const identity = { email: ADMIN_EMAIL, emailVerified: true, providerIds: ['google.com'] };

  it('grants admin only to the verified Google identity with the role', () => {
    expect(permissionsFor(identity, 'admin').isAdmin).toBe(true);
    expect(permissionsFor(identity, 'client').isAdmin).toBe(false);
    expect(permissionsFor({ ...identity, email: 'x@y.z' }, 'admin').isAdmin).toBe(false);
    expect(permissionsFor({ ...identity, emailVerified: false }, 'admin').isAdmin).toBe(false);
    expect(permissionsFor(null, 'admin').isAdmin).toBe(false);
  });

  it('keeps the rules file locked to the same admin email', () => {
    const rules = readFileSync('firestore.rules', 'utf8');
    const emails = rules.match(/[\w.+-]+@[\w-]+\.[a-z]+/g) ?? [];
    expect(emails.length).toBeGreaterThan(0);
    expect(new Set(emails)).toEqual(new Set([ADMIN_EMAIL]));
  });
});
