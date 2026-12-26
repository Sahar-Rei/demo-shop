import type { ApiProduct, CatalogDoc, CatalogProduct, SellerProductDoc } from './types';

/**
 * Pure merge of the three catalog sources. Precedence, per field:
 * admin override > API value. Custom and seller items are standalone.
 * Hidden items are kept (the admin panel needs them); the storefront filters.
 * Overrides whose API product no longer exists are ignored.
 */
export function mergeCatalog(
  api: readonly ApiProduct[],
  docs: readonly CatalogDoc[],
  seller: readonly SellerProductDoc[],
): CatalogProduct[] {
  const overrides = new Map(docs.flatMap((d) => (d.kind === 'override' ? [[d.id, d] as const] : [])));

  const fromApi = api.map((base): CatalogProduct => {
    const o = overrides.get(base.key);
    return {
      ...base,
      title: o?.title ?? base.title,
      priceCents: o?.priceCents ?? base.priceCents,
      stock: o?.stock ?? base.stock,
      source: 'api',
      overridden: o !== undefined,
      hidden: o?.hidden ?? false,
    };
  });

  const custom = docs.flatMap((d): CatalogProduct[] => {
    if (d.kind !== 'custom') return [];
    const { kind: _kind, id, ...fields } = d;
    return [{ ...fields, key: id, source: 'store', overridden: false }];
  });

  const listed = [...seller]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .map((s): CatalogProduct => {
      const { id, createdAtMs: _createdAt, ...fields } = s;
      return { ...fields, key: `seller_${id}`, source: 'seller', overridden: false, hidden: false };
    });

  return [...listed, ...custom, ...fromApi];
}

export type SortOrder = 'featured' | 'price-asc' | 'price-desc' | 'title';

export interface CatalogQuery {
  search: string;
  category: string;
  sort: SortOrder;
}

export function queryCatalog(
  products: readonly CatalogProduct[],
  { search, category, sort }: CatalogQuery,
): CatalogProduct[] {
  const needle = search.trim().toLowerCase();
  const matches = products.filter(
    (p) =>
      !p.hidden &&
      (!category || p.category === category) &&
      (!needle || `${p.title} ${p.description} ${p.category}`.toLowerCase().includes(needle)),
  );
  switch (sort) {
    case 'price-asc':
      return matches.sort((a, b) => a.priceCents - b.priceCents);
    case 'price-desc':
      return matches.sort((a, b) => b.priceCents - a.priceCents);
    case 'title':
      return matches.sort((a, b) => a.title.localeCompare(b.title));
    case 'featured':
      return matches;
  }
}
