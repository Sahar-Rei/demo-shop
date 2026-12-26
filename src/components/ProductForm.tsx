import { useState, type FormEvent } from 'react';
import { productFormSchema } from '../api/productForm';
import type { ProductInput } from '../firestore/catalog';
import { centsToInput } from '../payments/money';
import { Field } from './ui';

export function ProductForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: ProductInput | undefined;
  submitLabel: string;
  onSubmit: (input: ProductInput) => void;
}) {
  const [values, setValues] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    category: initial?.category ?? '',
    price: initial ? centsToInput(initial.priceCents) : '',
    stock: initial ? String(initial.stock) : '',
    imageUrl: initial?.imageUrl ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});

  const bind = (name: keyof typeof values) => ({
    name,
    className: 'input',
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = productFormSchema.safeParse(values);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message])));
      return;
    }
    setErrors({});
    onSubmit(result.data);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Field label="Title" error={errors.title}>
        <input {...bind('title')} maxLength={200} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Price (USD)" error={errors.price}>
          <input {...bind('price')} inputMode="decimal" />
        </Field>
        <Field label="Stock" error={errors.stock}>
          <input {...bind('stock')} inputMode="numeric" />
        </Field>
      </div>
      <Field label="Category" error={errors.category}>
        <input {...bind('category')} maxLength={60} />
      </Field>
      <Field label="Description" error={errors.description}>
        <textarea {...bind('description')} rows={3} maxLength={2000} />
      </Field>
      <Field label="Image URL (https)" error={errors.imageUrl}>
        <input {...bind('imageUrl')} type="url" placeholder="https://…" />
      </Field>
      <button type="submit" className="btn btn-primary w-full">
        {submitLabel}
      </button>
    </form>
  );
}
