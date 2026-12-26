import { useCallback, useRef, useState } from 'react';
import { useCart } from '../app/cart';
import { useAuth } from '../auth/context';
import { createOrderOnce } from '../firestore/orders';
import { simulateCharge, type SimulatedOutcome } from './gateway';
import { clearOrderId, fingerprint, getOrderId } from './idempotency';
import type { Order, OrderItem, PaymentMethod, Shipping } from './types';

export type CheckoutState =
  | { status: 'idle' }
  | { status: 'processing' }
  | { status: 'succeeded'; order: Order }
  | { status: 'declined'; reason: string }
  | { status: 'error'; reason: string };

export function useCheckout() {
  const { user } = useAuth();
  const { quote, dispatch } = useCart();
  const [state, setState] = useState<CheckoutState>({ status: 'idle' });
  // A ref, not state: a second click must be rejected before React re-renders.
  const inFlight = useRef(false);

  const submit = useCallback(
    async (input: { shipping: Shipping; method: PaymentMethod; outcome: SimulatedOutcome }) => {
      if (inFlight.current || !user?.email || !quote.isValid) return;
      inFlight.current = true;
      setState({ status: 'processing' });

      // Snapshot now: the live catalog may change while payment is processing.
      const items: OrderItem[] = quote.items.flatMap(({ qty, product }) =>
        product
          ? [
              {
                productKey: product.key,
                title: product.title,
                unitPriceCents: product.priceCents,
                qty,
                source: product.source,
                sellerId: product.sellerId ?? null,
              },
            ]
          : [],
      );
      const { subtotalCents, shippingCents, totalCents } = quote;

      try {
        const orderId = getOrderId(user.uid, fingerprint(items));
        const charge = await simulateCharge({
          amountCents: totalCents,
          method: input.method,
          outcome: input.outcome,
        });
        if (!charge.ok) {
          setState({ status: 'declined', reason: charge.reason });
          return;
        }
        const order = await createOrderOnce(orderId, {
          buyerUid: user.uid,
          buyerEmail: user.email,
          items,
          subtotalCents,
          shippingCents,
          totalCents,
          shipping: input.shipping,
          paymentMethod: input.method,
          paymentRef: charge.ref,
        });
        clearOrderId(user.uid);
        dispatch({ type: 'consume', items: order.items });
        setState({ status: 'succeeded', order });
      } catch (error) {
        console.error(error);
        setState({
          status: 'error',
          reason: 'We could not confirm your order. Retrying with the same cart will not create a duplicate.',
        });
      } finally {
        inFlight.current = false;
      }
    },
    [user, quote, dispatch],
  );

  const reset = useCallback(() => setState({ status: 'idle' }), []);

  return { state, submit, reset };
}
