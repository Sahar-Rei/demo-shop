import { formatMoney } from '../payments/money';
import { PAYMENT_METHODS, type Order } from '../payments/types';
import { Badge } from './ui';

export function OrderCard({ order, expanded = false }: { order: Order; expanded?: boolean }) {
  const method = PAYMENT_METHODS.find((m) => m.id === order.paymentMethod)?.label;
  const { shipping } = order;
  return (
    <details className="card p-4" open={expanded}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{new Date(order.createdAtMs).toLocaleString()}</span>
        <Badge tone="brand">{order.status}</Badge>
        <span className="ml-auto font-semibold tabular-nums">{formatMoney(order.totalCents)}</span>
      </summary>
      <div className="mt-3 space-y-3 border-t border-stone-200 pt-3 text-sm">
        <p className="text-xs break-all text-stone-500">
          Order {order.id}
          <br />
          {method} · {order.paymentRef}
        </p>
        <ul className="space-y-1">
          {order.items.map((item) => (
            <li key={item.productKey} className="flex justify-between gap-3">
              <span>
                {item.qty} × {item.title}
              </span>
              <span className="tabular-nums">{formatMoney(item.unitPriceCents * item.qty)}</span>
            </li>
          ))}
          <li className="flex justify-between text-stone-600">
            <span>Shipping</span>
            <span className="tabular-nums">{formatMoney(order.shippingCents)}</span>
          </li>
        </ul>
        <address className="text-stone-600 not-italic">
          {shipping.fullName}, {shipping.line1}
          {shipping.line2 && `, ${shipping.line2}`}, {shipping.postalCode} {shipping.city}, {shipping.country}
        </address>
      </div>
    </details>
  );
}
