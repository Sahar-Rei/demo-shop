import { collection, doc, getDocFromServer, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import type { NewOrder, Order } from '../payments/types';
import { requireFirebase } from './firebase';
import { orderSchema } from './schemas';
import { subscribeTo, type Subscribe } from './subscribe';

/**
 * Create-if-absent, keyed by the idempotency ID. If the order already exists it
 * is returned unchanged. Transactions fail while offline instead of queueing,
 * so the UI never reports success for an order the server has not accepted.
 */
export async function createOrderOnce(orderId: string, order: NewOrder): Promise<Order> {
  const { db } = requireFirebase();
  const ref = doc(db, 'orders', orderId);
  const toOrder = (data: unknown): Order => ({ ...orderSchema.parse(data), id: orderId });
  try {
    return await runTransaction(db, async (tx) => {
      const existing = await tx.get(ref);
      if (existing.exists()) return toOrder(existing.data());
      tx.set(ref, { ...order, status: 'PAID_DEMO', createdAt: serverTimestamp() });
      return { ...order, id: orderId, status: 'PAID_DEMO' as const, createdAtMs: Date.now() };
    });
  } catch (error) {
    // Losing a race to another tab can surface as a rules rejection (orders are
    // immutable). If the order is there, the purchase succeeded.
    const winner = await getDocFromServer(ref).catch(() => null);
    if (winner?.exists()) return toOrder(winner.data());
    throw error;
  }
}

/** Sorted client-side, so no composite index is needed. Paginate at scale. */
export const watchMyOrders =
  (uid: string): Subscribe<Order> =>
  (next, fail) => {
    const { db } = requireFirebase();
    return subscribeTo(
      query(collection(db, 'orders'), where('buyerUid', '==', uid)),
      orderSchema,
    )(
      (snapshot) =>
        next({ ...snapshot, docs: [...snapshot.docs].sort((a, b) => b.createdAtMs - a.createdAtMs) }),
      fail,
    );
  };
