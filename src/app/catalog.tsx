import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createCatalogAdapter } from '../api/adapters';
import { mergeCatalog } from '../api/mergeCatalog';
import type { ApiProduct, CatalogDoc, CatalogProduct, SellerProductDoc } from '../api/types';
import { watchCatalogDocs, watchSellerProducts } from '../firestore/catalog';
import { firebase } from '../firestore/firebase';
import { env } from './env';
import { useLiveQuery } from './useLiveQuery';

const adapter = createCatalogAdapter(env.catalogProvider, env.catalogUrl);

type Status = 'loading' | 'ready' | 'error';

interface CatalogState {
  products: CatalogProduct[];
  byKey: ReadonlyMap<string, CatalogProduct>;
  apiProducts: ApiProduct[];
  docs: CatalogDoc[];
  sellerProducts: SellerProductDoc[];
  apiStatus: Status;
  overridesStatus: Status;
  sellerStatus: Status;
  /** True while any source is still answering. */
  isLoading: boolean;
  retry: () => void;
}

const CatalogContext = createContext<CatalogState | null>(null);

export function useCatalog(): CatalogState {
  const value = useContext(CatalogContext);
  if (!value) throw new Error('useCatalog must be used inside CatalogProvider');
  return value;
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [api, setApi] = useState<{ products: ApiProduct[]; status: Status }>({ products: [], status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const overrides = useLiveQuery(firebase ? watchCatalogDocs : null);
  const seller = useLiveQuery(firebase ? watchSellerProducts : null);

  useEffect(() => {
    const controller = new AbortController();
    setApi((s) => ({ ...s, status: 'loading' }));
    adapter
      .fetchProducts(controller.signal)
      .then((products) => setApi({ products, status: 'ready' }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        setApi({ products: [], status: 'error' });
      });
    return () => controller.abort();
  }, [attempt]);

  const { retry: retryOverrides } = overrides;
  const { retry: retrySeller } = seller;
  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
    retryOverrides();
    retrySeller();
  }, [retryOverrides, retrySeller]);

  const value = useMemo<CatalogState>(() => {
    // Without the overrides we cannot know what is hidden or repriced,
    // so raw API products are withheld rather than shown with wrong data.
    const apiVisible = overrides.status === 'ready' ? api.products : [];
    const products = mergeCatalog(apiVisible, overrides.data, seller.data);
    return {
      products,
      byKey: new Map(products.map((p) => [p.key, p])),
      apiProducts: api.products,
      docs: overrides.data,
      sellerProducts: seller.data,
      apiStatus: api.status,
      overridesStatus: overrides.status,
      sellerStatus: seller.status,
      isLoading: [api.status, overrides.status, seller.status].includes('loading'),
      retry,
    };
  }, [api, overrides.data, overrides.status, seller.data, seller.status, retry]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
