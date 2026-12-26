import { ShoppingCart } from 'lucide-react';
import type { CatalogProduct } from '../api/types';
import { useCart } from '../app/cart';
import { MAX_LINES, MAX_QTY } from '../payments/cart';
import { useToast } from './toast';

export function AddToCartButton({ product }: { product: CatalogProduct }) {
  const { lines, dispatch } = useCart();
  const toast = useToast();
  const inCart = lines[product.key] ?? 0;
  const soldOut = product.stock === 0;
  const maxed = inCart >= Math.min(product.stock, MAX_QTY);

  const add = () => {
    if (inCart === 0 && Object.keys(lines).length >= MAX_LINES) {
      toast(`A cart can hold up to ${MAX_LINES} different products.`, 'error');
      return;
    }
    dispatch({ type: 'add', key: product.key, max: product.stock });
    toast(`Added “${product.title}” to your cart`);
  };

  return (
    <button className="btn btn-primary w-full" onClick={add} disabled={soldOut || maxed}>
      <ShoppingCart className="size-4" aria-hidden />
      {soldOut ? 'Sold out' : maxed ? 'All stock in cart' : inCart ? `Add another (${inCart})` : 'Add to cart'}
    </button>
  );
}
