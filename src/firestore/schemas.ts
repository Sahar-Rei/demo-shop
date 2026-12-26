import { Timestamp } from 'firebase/firestore';
import { z } from 'zod';
import { ROLES } from '../rbac/constants';
import { PAYMENT_METHODS, shippingSchema } from '../payments/types';

/** Everything read from Firestore is validated before the app trusts it. */
const cents = z.number().int().min(1).max(100_000_000);
const stock = z.number().int().min(0).max(1_000_000);
const title = z.string().min(1).max(200);
const imageUrl = z.string().url().startsWith('https://').max(2000);
const millis = z
  .instanceof(Timestamp)
  .nullish()
  .transform((t) => t?.toMillis() ?? Date.now());

export const userSchema = z.object({
  email: z.string(),
  displayName: z.string().default(''),
  photoURL: z.string().default(''),
  role: z.enum(ROLES),
  createdAt: millis,
});

export const catalogDocSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('override'),
    title: title.optional(),
    priceCents: cents.optional(),
    stock: stock.optional(),
    hidden: z.boolean(),
  }),
  z.object({
    kind: z.literal('custom'),
    title,
    description: z.string().max(2000),
    category: z.string().min(1).max(60),
    priceCents: cents,
    stock,
    imageUrl,
    hidden: z.boolean(),
  }),
]);

export const sellerProductSchema = z
  .object({
    sellerId: z.string().min(1),
    sellerName: z.string(),
    title,
    description: z.string().max(2000),
    category: z.string().min(1).max(60),
    priceCents: cents,
    stock,
    imageUrl,
    createdAt: millis,
  })
  .transform(({ createdAt, ...rest }) => ({ ...rest, createdAtMs: createdAt }));

export const orderSchema = z
  .object({
    buyerUid: z.string(),
    buyerEmail: z.string(),
    status: z.literal('PAID_DEMO'),
    items: z.array(
      z.object({
        productKey: z.string(),
        title: z.string(),
        unitPriceCents: z.number().int(),
        qty: z.number().int().positive(),
        source: z.enum(['api', 'seller', 'store']),
        sellerId: z.string().nullable(),
      }),
    ),
    subtotalCents: z.number().int(),
    shippingCents: z.number().int(),
    totalCents: z.number().int(),
    shipping: shippingSchema,
    paymentMethod: z.enum(PAYMENT_METHODS.map((m) => m.id)),
    paymentRef: z.string(),
    createdAt: millis,
  })
  .transform(({ createdAt, ...rest }) => ({ ...rest, createdAtMs: createdAt }));

export const auditSchema = z
  .object({
    actorUid: z.string(),
    targetUid: z.string(),
    from: z.enum(ROLES),
    to: z.enum(ROLES),
    at: millis,
  })
  .transform(({ at, ...rest }) => ({ ...rest, atMs: at }));
