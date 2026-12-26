import { ADMIN_EMAIL, type Role } from './constants';

export interface Identity {
  email: string | null;
  emailVerified: boolean;
  providerIds: readonly string[];
}

/** Mirrors isAdminIdentity() in firestore.rules. */
export function isAdminIdentity(user: Identity): boolean {
  return user.email === ADMIN_EMAIL && user.emailVerified && user.providerIds.includes('google.com');
}

export const initialRole = (user: Identity): Role => (isAdminIdentity(user) ? 'admin' : 'client');

export interface Permissions {
  isAdmin: boolean;
  canSell: boolean;
  canViewSellerArea: boolean;
}

/**
 * UI permissions only. Firestore rules are the enforcement layer.
 * A stored role of "admin" on any other account grants nothing.
 */
export function permissionsFor(user: Identity | null, role: Role | null): Permissions {
  const isAdmin = user !== null && role === 'admin' && isAdminIdentity(user);
  const canSell = user !== null && role === 'seller';
  return { isAdmin, canSell, canViewSellerArea: isAdmin || canSell };
}
