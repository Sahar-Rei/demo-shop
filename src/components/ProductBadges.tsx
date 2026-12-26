import type { CatalogProduct } from '../api/types';
import { Badge } from './ui';

export function SourceBadge({ product }: { product: CatalogProduct }) {
  if (product.overridden) return <Badge tone="amber">Overridden</Badge>;
  if (product.source === 'seller') return <Badge tone="brand">Seller</Badge>;
  if (product.source === 'store') return <Badge tone="violet">Store</Badge>;
  return <Badge tone="sky">API</Badge>;
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <Badge tone="red">Out of stock</Badge>;
  if (stock <= 5) return <Badge tone="amber">Only {stock} left</Badge>;
  return <Badge>In stock: {stock}</Badge>;
}
