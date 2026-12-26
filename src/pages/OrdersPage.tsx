import { CircleCheck } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../app/cart';
import { useCatalog } from '../app/catalog';
import { useLiveQuery } from '../app/useLiveQuery';
import { useAuth } from '../auth/context';
import { CartLineList, CartTotals } from '../components/CartLineList';
import { CheckoutForm } from '../components/CheckoutForm';
import { OrderCard } from '../components/OrderCard';
import { SignInPrompt } from '../components/SignInPrompt';
import { Banner, DemoBadge, EmptyState, PageSkeleton } from '../components/ui';
import { watchMyOrders } from '../firestore/orders';
import { useCheckout } from '../payments/useCheckout';

export default function OrdersPage() {
  const auth = useAuth();
  const catalog = useCatalog();
  const { quote } = useCart();
  const { state, submit, reset } = useCheckout();
  const uid = auth.status === 'signed-in' ? auth.user?.uid : undefined;
  const source = useMemo(() => (uid ? watchMyOrders(uid) : null), [uid]);
  const history = useLiveQuery(source);
  const processing = state.status === 'processing';

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Checkout</h1>

        {state.status === 'succeeded' ? (
          <div className="mx-auto max-w-xl space-y-3" role="status">
            <DemoBadge />
            <div className="flex items-center gap-2 text-brand-700">
              <CircleCheck aria-hidden />
              <h2 className="text-lg font-semibold">Order confirmed</h2>
            </div>
            <OrderCard order={state.order} expanded />
            <div className="flex gap-2">
              <Link to="/" className="btn btn-primary">
                Continue shopping
              </Link>
              <button className="btn" onClick={reset}>
                Close receipt
              </button>
            </div>
          </div>
        ) : quote.items.length === 0 ? (
          <EmptyState title="Your cart is empty" action={<Link to="/" className="btn btn-primary">Browse the catalog</Link>} />
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="card p-4">
              <h2 className="font-semibold">Cart summary</h2>
              <CartLineList locked={processing} />
              <div className="border-t border-stone-200 pt-3">
                <CartTotals />
              </div>
            </div>
            <div className="space-y-3">
              {(state.status === 'declined' || state.status === 'error') && <Banner>{state.reason}</Banner>}
              {!catalog.isLoading && quote.items.some((i) => !i.product) && catalog.apiStatus === 'error' && (
                <Banner onRetry={catalog.retry}>Some products could not be loaded.</Banner>
              )}
              {auth.status === 'loading' ? (
                <PageSkeleton />
              ) : auth.status === 'signed-in' ? (
                <CheckoutForm
                  defaultName={auth.user?.displayName ?? ''}
                  totalCents={quote.totalCents}
                  processing={processing}
                  disabled={!quote.isValid}
                  onSubmit={submit}
                />
              ) : (
                <SignInPrompt title="Sign in to check out" />
              )}
            </div>
          </div>
        )}
      </section>

      {uid && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Order history</h2>
          {history.status === 'loading' && <PageSkeleton />}
          {history.status === 'error' && <Banner onRetry={history.retry}>Order history could not be loaded.</Banner>}
          {history.status === 'ready' && history.data.length === 0 && (
            <p className="text-sm text-stone-600">No orders yet.</p>
          )}
          {history.data.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </section>
      )}
    </div>
  );
}
