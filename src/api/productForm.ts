import { z } from 'zod';
import type { OverrideInput, ProductInput } from '../firestore/catalog';
import { parseMoneyToCents } from '../payments/money';
import type { ApiProduct } from './types';

const price = z.string().transform((value, ctx) => {
  const cents = parseMoneyToCents(value);
  if (cents === null || cents < 1 || cents > 100_000_000) {
    ctx.addIssue({ code: 'custom', message: 'Enter a price such as 19.99' });
    return z.NEVER;
  }
  return cents;
});

const stock = z
  .string()
  .trim()
  .regex(/^\d{1,7}$/, 'Stock must be a whole number')
  .transform(Number)
  .refine((n) => n <= 1_000_000, 'Stock is too large');

const title = z.string().trim().min(1, 'Title is required').max(200, 'Title is too long');

export const productFormSchema = z
  .object({
    title,
    description: z.string().trim().max(2000, 'Description is too long'),
    category: z.string().trim().toLowerCase().min(1, 'Category is required').max(60, 'Category is too long'),
    price,
    stock,
    imageUrl: z
      .string()
      .trim()
      .max(2000)
      .url('Enter a full image URL')
      .startsWith('https://', 'The image URL must start with https://'),
  })
  .transform(({ price: priceCents, ...rest }): ProductInput => ({ ...rest, priceCents }));

export const overrideFormSchema = z
  .object({ title, price, stock })
  .transform(({ price: priceCents, ...rest }) => ({ ...rest, priceCents }));

/**
 * Stores only the fields that differ from the API, so upstream changes to the
 * others keep flowing through. Returns null when no override is needed.
 */
export function buildOverride(
  base: ApiProduct,
  edited: { title: string; priceCents: number; stock: number; hidden: boolean },
): OverrideInput | null {
  const override: OverrideInput = { hidden: edited.hidden };
  if (edited.title !== base.title) override.title = edited.title;
  if (edited.priceCents !== base.priceCents) override.priceCents = edited.priceCents;
  if (edited.stock !== base.stock) override.stock = edited.stock;
  return edited.hidden || Object.keys(override).length > 1 ? override : null;
}
