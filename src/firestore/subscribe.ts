import { onSnapshot, type Query } from 'firebase/firestore';
import type { z } from 'zod';

export interface Snapshot<T> {
  docs: T[];
  /** false while all we have is an empty local cache (e.g. offline). */
  confirmed: boolean;
}

export type Subscribe<T> = (
  next: (snapshot: Snapshot<T>) => void,
  fail: (error: Error) => void,
) => () => void;

/**
 * Live, validated query. Local writes show up immediately and are rolled back
 * by Firestore if the server rejects them, which gives us optimistic UI.
 */
export function subscribeTo<S extends z.ZodType<object>>(
  query: Query,
  schema: S,
): Subscribe<z.output<S> & { id: string }> {
  return (next, fail) =>
    onSnapshot(
      query,
      { includeMetadataChanges: true },
      (snapshot) => {
        const docs = snapshot.docs.flatMap((d) => {
          const parsed = schema.safeParse(d.data({ serverTimestamps: 'estimate' }));
          if (!parsed.success) {
            console.warn(`Skipping invalid document ${d.ref.path}`, parsed.error.issues);
            return [];
          }
          return [{ ...parsed.data, id: d.id }];
        });
        next({ docs, confirmed: !snapshot.metadata.fromCache || !snapshot.empty });
      },
      fail,
    );
}
