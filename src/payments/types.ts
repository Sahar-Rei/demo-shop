import { z } from 'zod';

const text = (label: string, max = 100) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

export const shippingSchema = z.object({
  fullName: text('Full name'),
  line1: text('Address', 200),
  line2: z.string().trim().max(200, 'Address line 2 is too long'),
  city: text('City'),
  postalCode: text('Postal code', 20),
  country: text('Country', 60),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number'),
});
export type Shipping = z.infer<typeof shippingSchema>;

/** Preset demo methods: the app never asks for or stores real card data. */
export const PAYMENT_METHODS = [
  { id: 'demo_visa', label: 'Demo Visa •••• 4242' },
  { id: 'demo_mastercard', label: 'Demo Mastercard •••• 4444' },
  { id: 'demo_wallet', label: 'Demo Wallet' },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['id'];

export interface OrderItem {
  productKey: string;
  title: string;
  unitPriceCents: number;
  qty: number;
  source: 'api' | 'seller' | 'store';
  sellerId: string | null;
}

export interface NewOrder {
  buyerUid: string;
  buyerEmail: string;
  items: OrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  shipping: Shipping;
  paymentMethod: PaymentMethod;
  paymentRef: string;
}

export interface Order extends NewOrder {
  id: string;
  status: 'PAID_DEMO';
  createdAtMs: number;
}
