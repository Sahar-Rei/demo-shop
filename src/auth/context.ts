import { createContext, useContext } from 'react';
import type { AuthIdentity, UserProfile } from '../firestore/users';
import type { Permissions } from '../rbac/roles';

export interface AuthState extends Permissions {
  status: 'loading' | 'signed-out' | 'signed-in' | 'unconfigured';
  user: AuthIdentity | null;
  profile: UserProfile | null;
  /** Set when the profile could not be created or read. */
  profileError: string | null;
  signingIn: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  retryProfile: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
