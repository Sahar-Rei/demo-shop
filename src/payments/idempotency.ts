/**
 * One order ID per (buyer, cart contents). It is used as the Firestore document
 * ID, so a retry, double click, reload or second tab resolves to the same order.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const storageKey = (uid: string) => `shop:checkout-attempt:${uid}`;

export function fingerprint(
  items: readonly { productKey: string; qty: number; unitPriceCents: number }[],
): string {
  return items
    .map((i) => `${i.productKey}:${i.qty}:${i.unitPriceCents}`)
    .sort()
    .join('|');
}

export function getOrderId(uid: string, print: string, store: Store = localStorage): string {
  try {
    const saved = JSON.parse(store.getItem(storageKey(uid)) ?? 'null') as unknown;
    if (
      saved &&
      typeof saved === 'object' &&
      'print' in saved &&
      'orderId' in saved &&
      saved.print === print &&
      typeof saved.orderId === 'string'
    ) {
      return saved.orderId;
    }
  } catch {
    // Unreadable entry: start a new attempt.
  }
  const orderId = `${uid}_${crypto.randomUUID()}`;
  try {
    store.setItem(storageKey(uid), JSON.stringify({ print, orderId }));
  } catch {
    // Storage blocked: the in-memory submit guard still applies.
  }
  return orderId;
}

export function clearOrderId(uid: string, store: Store = localStorage): void {
  try {
    store.removeItem(storageKey(uid));
  } catch {
    // Nothing to clear.
  }
}
