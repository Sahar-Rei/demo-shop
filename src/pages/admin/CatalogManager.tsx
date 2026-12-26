import { Eye, EyeOff, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { buildOverride, overrideFormSchema } from '../../api/productForm';
import type { ApiProduct, CatalogProduct } from '../../api/types';
import { useCatalog } from '../../app/catalog';
import { useAuth } from '../../auth/context';
import { ConfirmDialog, Dialog } from '../../components/Dialog';
import { SourceBadge, StockBadge } from '../../components/ProductBadges';
import { ProductForm } from '../../components/ProductForm';
import { useWrite } from '../../components/useWrite';
import { Badge, Banner, Field, PageSkeleton } from '../../components/ui';
import { deleteCatalogDoc, saveCustomProduct, saveOverride } from '../../firestore/catalog';
import { centsToInput, formatMoney } from '../../payments/money';

type Modal =
  | { type: 'create' }
  | { type: 'edit-custom'; product: CatalogProduct }
  | { type: 'edit-api'; product: CatalogProduct; base: ApiProduct }
  | { type: 'remove'; product: CatalogProduct }
  | null;

export function CatalogManager() {
  const { user } = useAuth();
  const catalog = useCatalog();
  const write = useWrite();
  const [modal, setModal] = useState<Modal>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'api' | 'store' | 'overridden' | 'hidden'>('all');
  if (!user) return null;

  const apiByKey = new Map(catalog.apiProducts.map((p) => [p.key, p]));
  const rows = catalog.products.filter(
    (p) =>
      p.source !== 'seller' &&
      p.title.toLowerCase().includes(search.trim().toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'overridden' ? p.overridden : filter === 'hidden' ? p.hidden : p.source === filter)),
  );

  const applyOverride = (base: ApiProduct, edited: Parameters<typeof buildOverride>[1], exists: boolean) => {
    const override = buildOverride(base, edited);
    if (override) write(saveOverride(base.key, override, user.uid), 'Override saved');
    else if (exists) write(deleteCatalogDoc(base.key), 'Reset to API values');
  };

  const toggleHidden = (p: CatalogProduct) => {
    if (p.source === 'store') {
      const { title, description, category, priceCents, stock, imageUrl } = p;
      write(
        saveCustomProduct(
          p.key,
          { title, description, category, priceCents, stock, imageUrl, hidden: !p.hidden },
          user.uid,
        ),
        p.hidden ? 'Item is visible again' : 'Item archived',
      );
      return;
    }
    const base = apiByKey.get(p.key);
    if (base) applyOverride(base, { ...p, hidden: !p.hidden }, p.overridden);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          className="input min-w-48 flex-1"
          placeholder="Search by title"
          aria-label="Search catalog"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input !w-auto" aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="all">All items</option>
          <option value="api">API</option>
          <option value="store">Store items</option>
          <option value="overridden">Overridden</option>
          <option value="hidden">Archived</option>
        </select>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
          <Plus className="size-4" aria-hidden /> New store item
        </button>
      </div>

      {catalog.isLoading && <PageSkeleton />}
      {(catalog.apiStatus === 'error' || catalog.overridesStatus === 'error') && (
        <Banner onRetry={catalog.retry}>Part of the catalog could not be loaded.</Banner>
      )}

      <ul className="space-y-2">
        {rows.map((p) => {
          const base = apiByKey.get(p.key);
          return (
            <li key={p.key} className="card flex flex-wrap items-center gap-3 p-3">
              <img src={p.imageUrl} alt="" loading="lazy" className="size-14 rounded-lg bg-stone-100 object-contain" />
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-medium">{p.title}</p>
                <p className="text-sm text-stone-600">
                  {formatMoney(p.priceCents)}
                  {base && base.priceCents !== p.priceCents && (
                    <span className="ml-1 text-stone-400 line-through">{formatMoney(base.priceCents)}</span>
                  )}
                </p>
                <div className="flex flex-wrap gap-1">
                  <SourceBadge product={p} />
                  <StockBadge stock={p.stock} />
                  {p.hidden && <Badge tone="red">Archived</Badge>}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  className="btn"
                  aria-label={`Edit ${p.title}`}
                  onClick={() => {
                    if (p.source === 'store') setModal({ type: 'edit-custom', product: p });
                    else if (base) setModal({ type: 'edit-api', product: p, base });
                  }}
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
                <button
                  className="btn"
                  aria-label={`${p.hidden ? 'Restore' : 'Archive'} ${p.title}`}
                  onClick={() => toggleHidden(p)}
                >
                  {p.hidden ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
                </button>
                {p.overridden && (
                  <button
                    className="btn"
                    aria-label={`Reset ${p.title} to API values`}
                    onClick={() => write(deleteCatalogDoc(p.key), 'Reset to API values')}
                  >
                    <RotateCcw className="size-4" aria-hidden />
                  </button>
                )}
                {p.source === 'store' && (
                  <button className="btn btn-danger" aria-label={`Delete ${p.title}`} onClick={() => setModal({ type: 'remove', product: p })}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {(modal?.type === 'create' || modal?.type === 'edit-custom') && (
        <Dialog title={modal.type === 'create' ? 'New store item' : 'Edit store item'} onClose={() => setModal(null)}>
          <ProductForm
            initial={modal.type === 'edit-custom' ? modal.product : undefined}
            submitLabel="Save"
            onSubmit={(input) => {
              const existing = modal.type === 'edit-custom' ? modal.product : null;
              write(
                saveCustomProduct(existing?.key ?? null, { ...input, hidden: existing?.hidden ?? false }, user.uid),
                'Store item saved',
              );
              setModal(null);
            }}
          />
        </Dialog>
      )}

      {modal?.type === 'edit-api' && (
        <Dialog title="Override API product" onClose={() => setModal(null)}>
          <OverrideForm
            product={modal.product}
            base={modal.base}
            onSubmit={(edited) => {
              applyOverride(modal.base, edited, modal.product.overridden);
              setModal(null);
            }}
          />
        </Dialog>
      )}

      {modal?.type === 'remove' && (
        <ConfirmDialog
          title="Delete store item?"
          message={`“${modal.product.title}” will be permanently removed.`}
          confirmLabel="Delete"
          onClose={() => setModal(null)}
          onConfirm={() => write(deleteCatalogDoc(modal.product.key), 'Store item deleted')}
        />
      )}
    </div>
  );
}

function OverrideForm({
  product,
  base,
  onSubmit,
}: {
  product: CatalogProduct;
  base: ApiProduct;
  onSubmit: (edited: { title: string; priceCents: number; stock: number; hidden: boolean }) => void;
}) {
  const [title, setTitle] = useState(product.title);
  const [price, setPrice] = useState(centsToInput(product.priceCents));
  const [stock, setStock] = useState(String(product.stock));
  const [hidden, setHidden] = useState(product.hidden);
  const [error, setError] = useState<string>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = overrideFormSchema.safeParse({ title, price, stock });
    if (!result.success) {
      setError(result.error.issues[0]?.message);
      return;
    }
    onSubmit({ ...result.data, hidden });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Field label="Title">
        <input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Price (API: ${centsToInput(base.priceCents)})`}>
          <input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label={`Stock (API: ${base.stock})`}>
          <input className="input" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
        Archived (hidden from the storefront)
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary w-full">
        Save override
      </button>
    </form>
  );
}
