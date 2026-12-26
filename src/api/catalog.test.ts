import { describe, expect, it } from 'vitest';
import { parseDummyJson, parseFakeStore } from './adapters';
import { mergeCatalog, queryCatalog } from './mergeCatalog';
import { buildOverride, productFormSchema } from './productForm';
import type { ApiProduct, CatalogDoc, SellerProductDoc } from './types';

const base: ApiProduct = {
  key: 'api_dummyjson_1',
  title: 'Lamp',
  description: 'Desk lamp',
  category: 'home',
  priceCents: 1999,
  stock: 3,
  imageUrl: 'https://example.com/lamp.png',
};

const listing: SellerProductDoc = {
  id: 'abc',
  sellerId: 's1',
  sellerName: 'Sam',
  title: 'Mug',
  description: '',
  category: 'kitchen',
  priceCents: 800,
  stock: 2,
  imageUrl: 'https://example.com/mug.png',
  createdAtMs: 1,
};

describe('adapters', () => {
  it('converts to cents and skips malformed records', () => {
    const products = parseDummyJson({
      products: [
        { id: 1, title: 'A', price: 9.99, stock: 2, thumbnail: 'https://x.test/a.png' },
        { id: 2, title: 'B', price: -1, thumbnail: 'https://x.test/b.png' },
        { id: 3, title: 'C', price: 1, thumbnail: 'javascript:alert(1)' },
      ],
    });
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({ key: 'api_dummyjson_1', priceCents: 999 });
  });

  it('gives FakeStore items a stand-in stock', () => {
    const [product] = parseFakeStore([{ id: 7, title: 'A', price: 109.95, image: 'https://x.test/a.png' }]);
    expect(product).toMatchObject({ key: 'api_fakestore_7', priceCents: 10995, stock: 20 });
  });
});

describe('mergeCatalog', () => {
  it('applies overrides field by field and marks them', () => {
    const docs: CatalogDoc[] = [{ kind: 'override', id: base.key, priceCents: 1500, hidden: false }];
    expect(mergeCatalog([base], docs, [])[0]).toMatchObject({
      title: 'Lamp',
      priceCents: 1500,
      overridden: true,
      source: 'api',
    });
  });

  it('ignores orphaned overrides and keeps seller and store items', () => {
    const docs: CatalogDoc[] = [
      { kind: 'override', id: 'api_dummyjson_999', hidden: false },
      { ...base, kind: 'custom', id: 'store_1', hidden: false },
    ];
    const merged = mergeCatalog([], docs, [listing]);
    expect(merged.map((p) => [p.key, p.source])).toEqual([
      ['seller_abc', 'seller'],
      ['store_1', 'store'],
    ]);
  });

  it('keeps archived items for admin but hides them from queries', () => {
    const merged = mergeCatalog([base], [{ kind: 'override', id: base.key, hidden: true }], []);
    expect(merged).toHaveLength(1);
    expect(queryCatalog(merged, { search: '', category: '', sort: 'featured' })).toHaveLength(0);
  });

  it('searches, filters and sorts', () => {
    const merged = mergeCatalog([base], [], [listing]);
    const titles = (q: Parameters<typeof queryCatalog>[1]) => queryCatalog(merged, q).map((p) => p.title);
    expect(titles({ search: 'desk', category: '', sort: 'featured' })).toEqual(['Lamp']);
    expect(titles({ search: '', category: 'kitchen', sort: 'featured' })).toEqual(['Mug']);
    expect(titles({ search: '', category: '', sort: 'price-asc' })).toEqual(['Mug', 'Lamp']);
  });
});

describe('admin and seller forms', () => {
  it('stores only changed fields, or nothing at all', () => {
    expect(buildOverride(base, { ...base, hidden: false })).toBeNull();
    expect(buildOverride(base, { ...base, stock: 0, hidden: false })).toEqual({ stock: 0, hidden: false });
    expect(buildOverride(base, { ...base, hidden: true })).toEqual({ hidden: true });
  });

  it('parses money exactly and rejects non-https images', () => {
    const input = {
      title: ' Pen ',
      description: '',
      category: 'Office',
      price: '0.29',
      stock: '5',
      imageUrl: 'https://x.test/pen.png',
    };
    expect(productFormSchema.parse(input)).toMatchObject({ title: 'Pen', category: 'office', priceCents: 29 });
    expect(productFormSchema.safeParse({ ...input, imageUrl: 'http://x.test/pen.png' }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...input, price: '1e3' }).success).toBe(false);
  });
});
