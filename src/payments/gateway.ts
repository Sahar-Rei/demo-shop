import type { PaymentMethod } from './types';

export type SimulatedOutcome = 'succeed' | 'decline';

export type ChargeResult = { ok: true; ref: string } | { ok: false; reason: string };

/**
 * Stand-in for a payment provider. No network calls and no real money.
 * Replace with a server-side integration before taking real payments.
 */
export async function simulateCharge(input: {
  amountCents: number;
  method: PaymentMethod;
  outcome: SimulatedOutcome;
  delayMs?: number;
}): Promise<ChargeResult> {
  await new Promise((resolve) => setTimeout(resolve, input.delayMs ?? 1400));
  if (input.amountCents <= 0) return { ok: false, reason: 'Invalid amount.' };
  if (input.outcome === 'decline') {
    return { ok: false, reason: 'The demo issuer declined this payment (QA toggle).' };
  }
  return { ok: true, ref: `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}` };
}
