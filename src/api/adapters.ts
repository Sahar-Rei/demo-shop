import { z } from 'zod';
import type { ApiProduct, CatalogAdapter } from './types';

const httpsUrl = z.string().url().startsWith('https://');

const toCents = (price: number): number => Math.round(price * 100);

/** One malformed record must not take the whole storefront down. */
function parseEach<T>(items: unknown[], schema: z.ZodType<T>): T[] {
  return items.flatMap((item) => {
    const result = schema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Catalog API responded with ${response.status}`);
  return response.json();
}

const dummyItem = z.object({
  id: z.number().int(),
  title: z.string().min(1),
  description: z.string().default(''),
  category: z.string().default('uncategorized'),
  price: z.number().positive(),
  stock: z.number().int().nonnegative().default(0),
  thumbnail: httpsUrl,
});

export function parseDummyJson(body: unknown): ApiProduct[] {
  const { products } = z.object({ products: z.array(z.unknown()) }).parse(body);
  return parseEach(products, dummyItem).map((p) => ({
    key: `api_dummyjson_${p.id}`,
    title: p.title,
    description: p.description,
    category: p.category,
    priceCents: toCents(p.price),
    stock: p.stock,
    imageUrl: p.thumbnail,
  }));
}

const fakeStoreItem = z.object({
  id: z.number().int(),
  title: z.string().min(1),
  description: z.string().default(''),
  category: z.string().default('uncategorized'),
  price: z.number().positive(),
  image: httpsUrl,
  rating: z.object({ count: z.number().int().nonnegative() }).optional(),
});

export function parseFakeStore(body: unknown): ApiProduct[] {
  return parseEach(z.array(z.unknown()).parse(body), fakeStoreItem).map((p) => ({
    key: `api_fakestore_${p.id}`,
    title: p.title,
    description: p.description,
    category: p.category,
    priceCents: toCents(p.price),
    // FakeStore has no stock field; its rating count is used as a stand-in.
    stock: p.rating?.count ?? 20,
    imageUrl: p.image,
  }));
}

const providers = {
  dummyjson: { url: 'https://dummyjson.com/products?limit=100', parse: parseDummyJson },
  fakestore: { url: 'https://fakestoreapi.com/products', parse: parseFakeStore },
} as const;

export function createCatalogAdapter(
  provider: keyof typeof providers,
  urlOverride?: string,
): CatalogAdapter {
  const { url, parse } = providers[provider];
  return {
    id: provider,
    fetchProducts: async (signal) => parse(await getJson(urlOverride ?? url, signal)),
  };
}
