/**
 * Security rules tests. Run with `npm run test:rules` (needs Java 21+).
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;

const ADMIN = { uid: 'admin1', email: 'mrsahargames0@gmail.com' };
const SELLER = { uid: 'seller1', email: 'seller@example.com' };
const OTHER_SELLER = { uid: 'seller2', email: 'seller2@example.com' };
const CLIENT = { uid: 'client1', email: 'client@example.com' };

function as(user: { uid: string; email: string }, extra: { verified?: boolean; provider?: string } = {}) {
  return env
    .authenticatedContext(user.uid, {
      email: user.email,
      email_verified: extra.verified ?? true,
      firebase: { sign_in_provider: (extra.provider ?? 'google.com') as 'google.com' | 'password', identities: {} },
    })
    .firestore() as unknown as Firestore;
}

const anonymous = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const profile = (email: string, role: string) => ({
  email,
  displayName: 'Test',
  photoURL: '',
  role,
  createdAt: serverTimestamp(),
});

const listing = (sellerId: string) => ({
  sellerId,
  sellerName: 'Shop',
  title: 'Mug',
  description: '',
  category: 'home',
  priceCents: 1200,
  stock: 4,
  imageUrl: 'https://example.com/mug.png',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const order = (uid: string, email: string) => ({
  buyerUid: uid,
  buyerEmail: email,
  status: 'PAID_DEMO',
  items: [{ productKey: 'api_dummyjson_1', title: 'X', unitPriceCents: 1000, qty: 1, source: 'api', sellerId: null }],
  subtotalCents: 1000,
  shippingCents: 599,
  totalCents: 1599,
  shipping: {
    fullName: 'A B',
    line1: '1 Street',
    line2: '',
    city: 'City',
    postalCode: '100000',
    country: 'UZ',
    phone: '+998901234567',
  },
  paymentMethod: 'demo_visa',
  paymentRef: 'DEMO-ABCD1234',
  createdAt: serverTimestamp(),
});

const ORDER_ID = `${CLIENT.uid}_0123456789abcdef0123`;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-shop',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'users', ADMIN.uid), profile(ADMIN.email, 'admin'));
    await setDoc(doc(db, 'users', SELLER.uid), profile(SELLER.email, 'seller'));
    await setDoc(doc(db, 'users', OTHER_SELLER.uid), profile(OTHER_SELLER.email, 'seller'));
    await setDoc(doc(db, 'users', CLIENT.uid), profile(CLIENT.email, 'client'));
    await setDoc(doc(db, 'sellerProducts', 'p1'), listing(SELLER.uid));
  });
});

function roleChange(db: Firestore, actorUid: string, targetUid: string, from: string, to: string) {
  const audit = doc(collection(db, 'roleAudit'));
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUid), { role: to, lastAuditId: audit.id });
  batch.set(audit, { actorUid, targetUid, from, to, at: serverTimestamp() });
  return batch.commit();
}

describe('users', () => {
  const NEW = { uid: 'new1', email: 'new@example.com' };

  it('creates a client profile but never a privileged one', async () => {
    const ref = doc(as(NEW), 'users', NEW.uid);
    await assertFails(setDoc(ref, profile(NEW.email, 'admin')));
    await assertFails(setDoc(ref, profile(NEW.email, 'seller')));
    await assertSucceeds(setDoc(ref, profile(NEW.email, 'client')));
  });

  it('blocks self-upgrade', async () => {
    const ref = doc(as(CLIENT), 'users', CLIENT.uid);
    await assertFails(updateDoc(ref, { role: 'seller' }));
    await assertFails(updateDoc(ref, { role: 'admin' }));
    await assertSucceeds(updateDoc(ref, { displayName: 'Renamed' }));
  });

  it('lets only the admin change roles, with an audit entry', async () => {
    await assertFails(roleChange(as(SELLER), SELLER.uid, CLIENT.uid, 'client', 'seller'));
    await assertFails(updateDoc(doc(as(ADMIN), 'users', CLIENT.uid), { role: 'seller' }));
    await assertFails(roleChange(as(ADMIN), ADMIN.uid, CLIENT.uid, 'client', 'admin'));
    await assertSucceeds(roleChange(as(ADMIN), ADMIN.uid, CLIENT.uid, 'client', 'seller'));
  });

  it('ignores a stored admin role on any other account', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore;
      await updateDoc(doc(db, 'users', CLIENT.uid), { role: 'admin' });
    });
    await assertFails(getDocs(collection(as(CLIENT), 'users')));
  });

  it('rejects the admin email when unverified or from another provider', async () => {
    await assertFails(getDocs(collection(as(ADMIN, { verified: false }), 'users')));
    await assertFails(getDocs(collection(as(ADMIN, { provider: 'password' }), 'users')));
    await assertSucceeds(getDocs(collection(as(ADMIN), 'users')));
  });
});

describe('sellerProducts', () => {
  it('is publicly readable', async () => {
    await assertSucceeds(getDoc(doc(anonymous(), 'sellerProducts', 'p1')));
  });

  it('allows only sellers to create, and only as themselves', async () => {
    await assertFails(setDoc(doc(as(CLIENT), 'sellerProducts', 'p2'), listing(CLIENT.uid)));
    await assertFails(setDoc(doc(as(SELLER), 'sellerProducts', 'p2'), listing(OTHER_SELLER.uid)));
    await assertSucceeds(setDoc(doc(as(SELLER), 'sellerProducts', 'p2'), listing(SELLER.uid)));
  });

  it('allows only the owner to edit or delete', async () => {
    await assertFails(deleteDoc(doc(as(OTHER_SELLER), 'sellerProducts', 'p1')));
    await assertFails(deleteDoc(doc(as(ADMIN), 'sellerProducts', 'p1')));
    await assertFails(
      updateDoc(doc(as(SELLER), 'sellerProducts', 'p1'), {
        sellerId: OTHER_SELLER.uid,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(doc(as(SELLER), 'sellerProducts', 'p1'), { stock: 9, updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(deleteDoc(doc(as(SELLER), 'sellerProducts', 'p1')));
  });

  it('rejects invalid values', async () => {
    const db = as(SELLER);
    await assertFails(setDoc(doc(db, 'sellerProducts', 'p3'), { ...listing(SELLER.uid), priceCents: -1 }));
    await assertFails(setDoc(doc(db, 'sellerProducts', 'p3'), { ...listing(SELLER.uid), imageUrl: 'javascript:alert(1)' }));
    await assertFails(setDoc(doc(db, 'sellerProducts', 'p3'), { ...listing(SELLER.uid), featured: true }));
  });
});

describe('productOverrides', () => {
  const override = (uid: string) => ({
    kind: 'override',
    priceCents: 500,
    hidden: false,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });

  it('is writable by the admin only', async () => {
    const id = 'api_dummyjson_1';
    await assertFails(setDoc(doc(as(SELLER), 'productOverrides', id), override(SELLER.uid)));
    await assertSucceeds(setDoc(doc(as(ADMIN), 'productOverrides', id), override(ADMIN.uid)));
    await assertSucceeds(getDoc(doc(anonymous(), 'productOverrides', id)));
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'productOverrides', id)));
  });
});

describe('orders', () => {
  it('allows the transaction to probe only its own order ID', async () => {
    await assertSucceeds(getDoc(doc(as(CLIENT), 'orders', ORDER_ID)));
    await assertFails(getDoc(doc(as(SELLER), 'orders', ORDER_ID)));
  });

  it('creates once, then is immutable and private', async () => {
    const ref = doc(as(CLIENT), 'orders', ORDER_ID);
    await assertSucceeds(setDoc(ref, order(CLIENT.uid, CLIENT.email)));
    await assertFails(setDoc(ref, order(CLIENT.uid, CLIENT.email)));
    await assertFails(updateDoc(ref, { totalCents: 1 }));
    await assertFails(deleteDoc(ref));
    await assertFails(getDoc(doc(as(SELLER), 'orders', ORDER_ID)));
    await assertSucceeds(getDoc(doc(as(ADMIN), 'orders', ORDER_ID)));
    await assertSucceeds(
      getDocs(query(collection(as(CLIENT), 'orders'), where('buyerUid', '==', CLIENT.uid))),
    );
    await assertFails(getDocs(collection(as(CLIENT), 'orders')));
  });

  it('rejects forged ownership and inconsistent totals', async () => {
    const ref = doc(as(CLIENT), 'orders', ORDER_ID);
    await assertFails(setDoc(ref, order(SELLER.uid, CLIENT.email)));
    await assertFails(setDoc(ref, { ...order(CLIENT.uid, CLIENT.email), totalCents: 1 }));
    await assertFails(setDoc(ref, { ...order(CLIENT.uid, CLIENT.email), status: 'PAID' }));
  });
});
