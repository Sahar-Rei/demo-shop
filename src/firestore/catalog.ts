import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { CatalogDoc, SellerProductDoc } from '../api/types';
import { requireFirebase } from './firebase';
import { catalogDocSchema, sellerProductSchema } from './schemas';
import { subscribeTo, type Subscribe } from './subscribe';

export interface ProductInput {
  title: string;
  description: string;
  category: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
}

export interface OverrideInput {
  title?: string;
  priceCents?: number;
  stock?: number;
  hidden: boolean;
}

export const watchCatalogDocs: Subscribe<CatalogDoc> = (next, fail) =>
  subscribeTo(collection(requireFirebase().db, 'productOverrides'), catalogDocSchema)(next, fail);

export const watchSellerProducts: Subscribe<SellerProductDoc> = (next, fail) =>
  subscribeTo(collection(requireFirebase().db, 'sellerProducts'), sellerProductSchema)(next, fail);

const overrideRef = (key: string) => doc(requireFirebase().db, 'productOverrides', key);

/** Full replace (no merge), so a field that was cleared really goes away. */
export function saveOverride(key: string, input: OverrideInput, adminUid: string): Promise<void> {
  return setDoc(overrideRef(key), {
    ...input,
    kind: 'override',
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
}

export function saveCustomProduct(
  key: string | null,
  input: ProductInput & { hidden: boolean },
  adminUid: string,
): Promise<void> {
  return setDoc(overrideRef(key ?? `store_${crypto.randomUUID()}`), {
    ...input,
    kind: 'custom',
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
}

/** Resets an API product to raw API state, or removes a custom store item. */
export const deleteCatalogDoc = (key: string): Promise<void> => deleteDoc(overrideRef(key));

export async function createSellerProduct(
  seller: { uid: string; name: string },
  input: ProductInput,
): Promise<void> {
  await addDoc(collection(requireFirebase().db, 'sellerProducts'), {
    ...input,
    sellerId: seller.uid,
    sellerName: seller.name.slice(0, 100) || 'Seller',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function updateSellerProduct(id: string, input: ProductInput): Promise<void> {
  return updateDoc(doc(requireFirebase().db, 'sellerProducts', id), {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

export const deleteSellerProduct = (id: string): Promise<void> =>
  deleteDoc(doc(requireFirebase().db, 'sellerProducts', id));
