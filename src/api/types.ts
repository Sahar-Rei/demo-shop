/** A product as delivered by an external catalog, already normalised. */
export interface ApiProduct {
  /** Stable, provider-scoped, safe as a Firestore document ID. */
  key: string;
  title: string;
  description: string;
  category: string;
  /** Money is always integer cents. */
  priceCents: number;
  stock: number;
  imageUrl: string;
}

export interface CatalogAdapter {
  readonly id: string;
  fetchProducts(signal: AbortSignal): Promise<ApiProduct[]>;
}

export interface OverrideDoc {
  kind: 'override';
  id: string;
  title?: string | undefined;
  priceCents?: number | undefined;
  stock?: number | undefined;
  hidden: boolean;
}

export interface CustomDoc {
  kind: 'custom';
  id: string;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  hidden: boolean;
}

export type CatalogDoc = OverrideDoc | CustomDoc;

export interface SellerProductDoc {
  id: string;
  sellerId: string;
  sellerName: string;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  createdAtMs: number;
}

export type ProductSource = 'api' | 'seller' | 'store';

export interface CatalogProduct extends ApiProduct {
  source: ProductSource;
  overridden: boolean;
  hidden: boolean;
  sellerId?: string | undefined;
  sellerName?: string | undefined;
}
