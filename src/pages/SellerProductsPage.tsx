import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { SellerProductDoc } from '../api/types';
import { useCatalog } from '../app/catalog';
import { useAuth } from '../auth/context';
import { ConfirmDialog, Dialog } from '../components/Dialog';
import { StockBadge } from '../components/ProductBadges';
import { ProductForm } from '../components/ProductForm';
import { useWrite } from '../components/useWrite';
import { Banner, EmptyState, PageSkeleton } from '../components/ui';
import { createSellerProduct, deleteSellerProduct, updateSellerProduct } from '../firestore/catalog';
import { formatMoney } from '../payments/money';

type Editing = { mode: 'create' } | { mode: 'edit'; product: SellerProductDoc } | null;

export default function SellerProductsPage() {
  const { user, canSell } = useAuth();
  const { sellerProducts, sellerStatus, retry } = useCatalog();
  const write = useWrite();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<SellerProductDoc | null>(null);
  if (!user) return null;

  // Sellers see their own listings. The admin gets a read-only view of all.
  const visible = sellerProducts
    .filter((p) => !canSell || p.sellerId === user.uid)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{canSell ? 'My products' : 'Seller listings (read-only)'}</h1>
        {canSell && (
          <button className="btn btn-primary" onClick={() => setEditing({ mode: 'create' })}>
            <Plus className="size-4" aria-hidden /> Add product
          </button>
        )}
      </div>

      {sellerStatus === 'loading' && <PageSkeleton />}
      {sellerStatus === 'error' && <Banner onRetry={retry}>Listings could not be loaded.</Banner>}
      {sellerStatus === 'ready' && visible.length === 0 && (
        <EmptyState title="No listings yet">
          {canSell ? 'Add your first product to show it in the store.' : 'No seller has listed a product.'}
        </EmptyState>
      )}

      <ul className="space-y-2">
        {visible.map((p) => (
          <li key={p.id} className="card flex flex-wrap items-center gap-3 p-3">
            <img src={p.imageUrl} alt="" className="size-16 rounded-lg bg-stone-100 object-contain" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{p.title}</p>
              <p className="text-sm text-stone-600">
                {formatMoney(p.priceCents)} · {p.category}
                {!canSell && ` · ${p.sellerName} (${p.sellerId})`}
              </p>
              <StockBadge stock={p.stock} />
            </div>
            {canSell && p.sellerId === user.uid && (
              <div className="flex gap-2">
                <button className="btn" aria-label={`Edit ${p.title}`} onClick={() => setEditing({ mode: 'edit', product: p })}>
                  <Pencil className="size-4" aria-hidden />
                </button>
                <button className="btn btn-danger" aria-label={`Delete ${p.title}`} onClick={() => setDeleting(p)}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing && canSell && (
        <Dialog title={editing.mode === 'create' ? 'New product' : 'Edit product'} onClose={() => setEditing(null)}>
          <ProductForm
            initial={editing.mode === 'edit' ? editing.product : undefined}
            submitLabel={editing.mode === 'create' ? 'Publish' : 'Save changes'}
            onSubmit={(input) => {
              if (editing.mode === 'create') {
                write(createSellerProduct({ uid: user.uid, name: user.displayName ?? '' }, input), 'Product published');
              } else {
                write(updateSellerProduct(editing.product.id, input), 'Product updated');
              }
              setEditing(null);
            }}
          />
        </Dialog>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete product?"
          message={`“${deleting.title}” will be removed from the store.`}
          confirmLabel="Delete"
          onClose={() => setDeleting(null)}
          onConfirm={() => write(deleteSellerProduct(deleting.id), 'Product deleted')}
        />
      )}
    </div>
  );
}
