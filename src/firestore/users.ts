import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { initialRole, type Identity } from '../rbac/roles';
import type { Role } from '../rbac/constants';
import { requireFirebase } from './firebase';
import { auditSchema, userSchema } from './schemas';
import { subscribeTo } from './subscribe';

export interface AuthIdentity extends Identity {
  uid: string;
  displayName: string | null;
  photoURL: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: Role;
  createdAt: number;
}

/** Creates the profile on first login; never touches an existing role or createdAt. */
export async function upsertProfile(user: AuthIdentity): Promise<void> {
  const { db } = requireFirebase();
  const ref = doc(db, 'users', user.uid);
  const fields = {
    email: user.email ?? '',
    displayName: (user.displayName ?? '').slice(0, 200),
    photoURL: (user.photoURL ?? '').slice(0, 2000),
    lastLoginAt: serverTimestamp(),
  };
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(ref);
    if (!existing.exists()) {
      tx.set(ref, { ...fields, role: initialRole(user), createdAt: serverTimestamp() });
      return;
    }
    // Self-heal the designated admin if the document predates the admin role.
    const repair = initialRole(user) === 'admin' && existing.data().role !== 'admin';
    tx.update(ref, repair ? { ...fields, role: 'admin' } : fields);
  });
}

export function watchProfile(
  uid: string,
  next: (profile: UserProfile | null) => void,
  fail: (error: Error) => void,
): () => void {
  const { db } = requireFirebase();
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      const parsed = userSchema.safeParse(snapshot.data({ serverTimestamps: 'estimate' }));
      if (parsed.success) next({ ...parsed.data, id: snapshot.id });
      // A server-confirmed missing or malformed profile must not spin forever.
      else if (!snapshot.metadata.fromCache) fail(new Error('Invalid user profile'));
    },
    fail,
  );
}

export const watchUsers = () => {
  const { db } = requireFirebase();
  return subscribeTo(query(collection(db, 'users'), limit(500)), userSchema);
};

export const watchRoleAudit = () => {
  const { db } = requireFirebase();
  return subscribeTo(query(collection(db, 'roleAudit'), orderBy('at', 'desc'), limit(20)), auditSchema);
};

/**
 * Role change plus audit entry in one atomic batch. The rules require both and
 * only allow client <-> seller, so a stale screen cannot make a wrong change.
 */
export function changeRole(
  actorUid: string,
  target: { id: string; role: Role },
  to: 'client' | 'seller',
): Promise<void> {
  const { db } = requireFirebase();
  const audit = doc(collection(db, 'roleAudit'));
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', target.id), { role: to, lastAuditId: audit.id });
  batch.set(audit, {
    actorUid,
    targetUid: target.id,
    from: target.role,
    to,
    at: serverTimestamp(),
  });
  return batch.commit();
}
