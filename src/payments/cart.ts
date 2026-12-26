import { z } from 'zod';
import type { CatalogProduct } from '../api/types';

/** Both limits are also enforced by firestore.rules. */
export const MAX_LINES = 50;
export const MAX_QTY = 99;

/**
 * The cart stores only keys and quantities. Prices are always resolved from the
 * live catalog, so a stale browser cannot keep an old price on screen.
 */
export type CartLines = Readonly<Record<string, number>>;

export type CartAction =
  | { type: 'add'; key: string; max: number }
  | { type: 'setQty'; key: string; qty: number }
  | { type: 'remove'; key: string }
  | { type: 'consume'; items: readonly { productKey: string; qty: number }[] }
  | { type: 'replace'; lines: CartLines }
  | { type: 'clear' };

export function cartReducer(lines: CartLines, action: CartAction): CartLines {
  switch (action.type) {
    case 'add': {
      const current = lines[action.key] ?? 0;
      const next = Math.min(current + 1, action.max, MAX_QTY);
      if (next <= current) return lines;
      if (current === 0 && Object.keys(lines).length >= MAX_LINES) return lines;
      return { ...lines, [action.key]: next };
    }
    case 'setQty': {
      if (!(action.key in lines)) return lines;
      const qty = Math.min(Math.trunc(action.qty), MAX_QTY);
      if (qty < 1) return cartReducer(lines, { type: 'remove', key: action.key });
      return { ...lines, [action.key]: qty };
    }
    case 'remove': {
      const { [action.key]: _removed, ...rest } = lines;
      return rest;
    }
    case 'consume': {
      // Subtract what was bought; anything added during payment stays.
      const next: Record<string, number> = { ...lines };
      for (const { productKey, qty } of action.items) {
        const left = (next[productKey] ?? 0) - qty;
        if (left > 0) next[productKey] = left;
        else delete next[productKey];
      }
      return next;
    }
    case 'replace':
      return action.lines;
    case 'clear':
      return {};
  }
}

const storedSchema = z.record(z.string(), z.number().int().min(1).max(MAX_QTY));

export function parseStoredCart(raw: string | null): CartLines {
  if (!raw) return {};
  try {
    const result = storedSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

export interface CartItem {
  key: string;
  qty: number;
  product: CatalogProduct | null;
  problem: 'unavailable' | 'insufficient-stock' | null;
}

export const shippingFor = (subtotalCents: number): number =>
  subtotalCents === 0 || subtotalCents >= 5000 ? 0 : 599;

export function quoteCart(lines: CartLines, products: ReadonlyMap<string, CatalogProduct>) {
  const items = Object.entries(lines).map(([key, qty]): CartItem => {
    const found = products.get(key);
    const product = found && !found.hidden ? found : null;
    const problem = !product ? 'unavailable' : qty > product.stock ? 'insufficient-stock' : null;
    return { key, qty, product, problem };
  });
  const subtotalCents = items.reduce((sum, i) => sum + (i.product?.priceCents ?? 0) * i.qty, 0);
  const shippingCents = shippingFor(subtotalCents);
  return {
    items,
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    count: items.reduce((sum, i) => sum + i.qty, 0),
    isValid: items.length > 0 && items.every((i) => i.problem === null),
  };
}

export type Quote = ReturnType<typeof quoteCart>;
