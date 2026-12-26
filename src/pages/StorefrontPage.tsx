import { Search } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { queryCatalog, type SortOrder } from '../api/mergeCatalog';
import { useCatalog } from '../app/catalog';
import { AddToCartButton } from '../components/AddToCartButton';
import { Dialog } from '../components/Dialog';
import { SourceBadge, StockBadge } from '../components/ProductBadges';
import { Banner, EmptyState, Skeleton } from '../components/ui';
import { formatMoney } from '../payments/money';

const SORTS: { value: SortOrder; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'title', label: 'Name: A to Z' },
];

export default function StorefrontPage() {
  const catalog = useCatalog();
  // Filters live in the URL: shareable, and Back works as expected.
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const sort = SORTS.find((s) => s.value === params.get('sort'))?.value ?? 'featured';
  const selected = catalog.byKey.get(params.get('product') ?? '');

  const setParam = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: name !== 'product' },
    );

  const categories = useMemo(
    () => [...new Set(catalog.products.filter((p) => !p.hidden).map((p) => p.category))].sort(),
    [catalog.products],
  );
  const results = useMemo(
    () => queryCatalog(catalog.products, { search, category, sort }),
    [catalog.products, search, category, sort],
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Catalog</h1>

      {catalog.apiStatus === 'error' && (
        <Banner onRetry={catalog.retry}>The catalog API is unreachable. API products are not shown.</Banner>
      )}
      {catalog.overridesStatus === 'error' && (
        <Banner onRetry={catalog.retry}>
          Store adjustments could not be loaded, so API products are hidden to avoid wrong prices.
        </Banner>
      )}
      {catalog.sellerStatus === 'error' && (
        <Banner onRetry={catalog.retry}>Seller listings could not be loaded.</Banner>
      )}

      <div className="grid gap-2 sm:grid-cols-[1fr_12rem_12rem]">
        <label className="relative">
          <span className="sr-only">Search products</span>
          <Search className="absolute top-2.5 left-3 size-4 text-stone-400" aria-hidden />
          <input
            type="search"
            className="input !pl-9"
            placeholder="Search products"
            value={search}
            onChange={(e) => setParam('q', e.target.value)}
          />
        </label>
        <select aria-label="Category" className="input" value={category} onChange={(e) => setParam('category', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select aria-label="Sort by" className="input" value={sort} onChange={(e) => setParam('sort', e.target.value)}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {catalog.isLoading && results.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" role="status" aria-label="Loading products">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState title="No products found">Try a different search or category.</EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {results.map((p) => (
            <li key={p.key} className="card flex flex-col overflow-hidden">
              <button className="flex flex-1 flex-col text-left" onClick={() => setParam('product', p.key)}>
                <img src={p.imageUrl} alt="" loading="lazy" className="aspect-square w-full bg-stone-100 object-contain" />
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <h2 className="line-clamp-2 text-sm font-medium">{p.title}</h2>
                  <div className="flex flex-wrap gap-1">
                    <SourceBadge product={p} />
                    <StockBadge stock={p.stock} />
                  </div>
                  <p className="mt-auto text-lg font-semibold tabular-nums">{formatMoney(p.priceCents)}</p>
                </div>
              </button>
              <div className="px-3 pb-3">
                <AddToCartButton product={p} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {selected && !selected.hidden && (
        <Dialog title={selected.title} drawer onClose={() => setParam('product', '')}>
          <div className="space-y-4">
            <img src={selected.imageUrl} alt={selected.title} className="max-h-80 w-full rounded-lg bg-stone-100 object-contain" />
            <div className="flex flex-wrap gap-1">
              <SourceBadge product={selected} />
              <StockBadge stock={selected.stock} />
            </div>
            <p className="text-2xl font-semibold">{formatMoney(selected.priceCents)}</p>
            <p className="text-sm text-stone-500">
              {selected.category}
              {selected.sellerName && ` · Sold by ${selected.sellerName}`}
            </p>
            <p className="text-sm whitespace-pre-line text-stone-700">{selected.description}</p>
            <AddToCartButton product={selected} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
