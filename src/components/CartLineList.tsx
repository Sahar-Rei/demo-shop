import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '../app/cart';
import { useCatalog } from '../app/catalog';
import { MAX_QTY } from '../payments/cart';
import { formatMoney } from '../payments/money';
import { Skeleton } from './ui';

export function CartLineList({ locked = false }: { locked?: boolean }) {
  const { quote, dispatch } = useCart();
  const { isLoading } = useCatalog();

  return (
    <ul className="divide-y divide-stone-200">
      {quote.items.map(({ key, qty, product, problem }) => {
        if (!product && isLoading) {
          return (
            <li key={key} className="py-3">
              <Skeleton className="h-14" />
            </li>
          );
        }
        const name = product?.title ?? 'Unavailable product';
        return (
          <li key={key} className="flex gap-3 py-3">
            {product ? (
              <img src={product.imageUrl} alt="" className="size-14 rounded-lg bg-stone-100 object-contain" />
            ) : (
              <div className="size-14 rounded-lg bg-stone-100" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{name}</p>
              {product && <p className="text-sm text-stone-600">{formatMoney(product.priceCents)}</p>}
              {problem && (
                <p role="alert" className="text-xs text-red-700">
                  {problem === 'unavailable'
                    ? 'No longer available. Remove it to continue.'
                    : `Only ${product?.stock ?? 0} in stock. Lower the quantity.`}
                </p>
              )}
              <div className="mt-1 flex items-center gap-1">
                <button
                  className="btn !p-1"
                  aria-label={`Decrease quantity of ${name}`}
                  disabled={locked || !product}
                  onClick={() =>
                    dispatch({ type: 'setQty', key, qty: Math.min(qty - 1, product?.stock ?? 0) })
                  }
                >
                  <Minus className="size-3" aria-hidden />
                </button>
                <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
                <button
                  className="btn !p-1"
                  aria-label={`Increase quantity of ${name}`}
                  disabled={locked || !product || qty >= Math.min(product.stock, MAX_QTY)}
                  onClick={() => dispatch({ type: 'setQty', key, qty: qty + 1 })}
                >
                  <Plus className="size-3" aria-hidden />
                </button>
                <button
                  className="btn btn-danger ml-auto !p-1"
                  aria-label={`Remove ${name}`}
                  disabled={locked}
                  onClick={() => dispatch({ type: 'remove', key })}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function CartTotals() {
  const { quote } = useCart();
  return (
    <dl className="space-y-1 text-sm">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(quote.subtotalCents)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Shipping (free from $50)</dt>
        <dd className="tabular-nums">{quote.shippingCents ? formatMoney(quote.shippingCents) : 'Free'}</dd>
      </div>
      <div className="flex justify-between text-base font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatMoney(quote.totalCents)}</dd>
      </div>
    </dl>
  );
}
