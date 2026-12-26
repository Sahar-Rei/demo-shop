import { Link } from 'react-router-dom';
import { useCart } from '../app/cart';
import { CartLineList, CartTotals } from './CartLineList';
import { Dialog } from './Dialog';

export function CartDrawer({ onClose }: { onClose: () => void }) {
  const { quote } = useCart();
  return (
    <Dialog title="Your cart" drawer onClose={onClose}>
      {quote.items.length === 0 ? (
        <p className="py-8 text-center text-sm text-stone-600">Your cart is empty.</p>
      ) : (
        <>
          <CartLineList />
          <div className="mt-4 space-y-4 border-t border-stone-200 pt-4">
            <CartTotals />
            <Link to="/orders" onClick={onClose} className="btn btn-primary w-full">
              Go to checkout
            </Link>
          </div>
        </>
      )}
    </Dialog>
  );
}
