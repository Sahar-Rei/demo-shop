import { useState, type FormEvent } from 'react';
import type { SimulatedOutcome } from '../payments/gateway';
import { formatMoney } from '../payments/money';
import { PAYMENT_METHODS, shippingSchema, type PaymentMethod, type Shipping } from '../payments/types';
import { DemoBadge, Field } from './ui';

const FIELDS: { name: keyof Shipping; label: string; autoComplete: string; wide?: boolean }[] = [
  { name: 'fullName', label: 'Full name', autoComplete: 'name', wide: true },
  { name: 'line1', label: 'Address', autoComplete: 'address-line1', wide: true },
  { name: 'line2', label: 'Address line 2 (optional)', autoComplete: 'address-line2', wide: true },
  { name: 'city', label: 'City', autoComplete: 'address-level2' },
  { name: 'postalCode', label: 'Postal code', autoComplete: 'postal-code' },
  { name: 'country', label: 'Country', autoComplete: 'country-name' },
  { name: 'phone', label: 'Phone', autoComplete: 'tel' },
];

const emptyShipping: Shipping = {
  fullName: '',
  line1: '',
  line2: '',
  city: '',
  postalCode: '',
  country: '',
  phone: '',
};

export function CheckoutForm({
  defaultName,
  totalCents,
  processing,
  disabled,
  onSubmit,
}: {
  defaultName: string;
  totalCents: number;
  processing: boolean;
  disabled: boolean;
  onSubmit: (input: { shipping: Shipping; method: PaymentMethod; outcome: SimulatedOutcome }) => void;
}) {
  const [values, setValues] = useState<Shipping>({ ...emptyShipping, fullName: defaultName });
  const [errors, setErrors] = useState<Partial<Record<keyof Shipping, string>>>({});
  const [method, setMethod] = useState<PaymentMethod>('demo_visa');
  const [outcome, setOutcome] = useState<SimulatedOutcome>('succeed');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = shippingSchema.safeParse(values);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message])));
      return;
    }
    setErrors({});
    onSubmit({ shipping: result.data, method, outcome });
  };

  return (
    <form onSubmit={submit} noValidate className="card space-y-4 p-4">
      <DemoBadge />
      <fieldset disabled={processing} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <div key={f.name} className={f.wide ? 'col-span-2' : ''}>
              <Field label={f.label} error={errors[f.name]}>
                <input
                  className="input"
                  name={f.name}
                  autoComplete={f.autoComplete}
                  value={values[f.name]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                />
              </Field>
            </div>
          ))}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Payment method (simulated)</legend>
          {PAYMENT_METHODS.map((m) => (
            <label key={m.id} className="flex items-center gap-2 rounded-lg border border-stone-200 p-2 text-sm">
              <input type="radio" name="method" checked={method === m.id} onChange={() => setMethod(m.id)} />
              {m.label}
            </label>
          ))}
        </fieldset>

        <Field label="QA: simulated result">
          <select className="input" value={outcome} onChange={(e) => setOutcome(e.target.value as SimulatedOutcome)}>
            <option value="succeed">Succeed</option>
            <option value="decline">Decline</option>
          </select>
        </Field>
      </fieldset>

      <button type="submit" className="btn btn-primary w-full" disabled={processing || disabled}>
        {processing ? 'Processing…' : `Pay ${formatMoney(totalCents)} (demo)`}
      </button>
    </form>
  );
}
