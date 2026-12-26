import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '../components/toast';
import { firebase } from '../firestore/firebase';
import { upsertProfile, watchProfile, type AuthIdentity, type UserProfile } from '../firestore/users';
import { permissionsFor } from '../rbac/roles';
import * as service from './authService';
import { AuthContext, type AuthState } from './context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  // undefined = Firebase has not reported yet.
  const [user, setUser] = useState<AuthIdentity | null | undefined>(firebase ? undefined : null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!firebase) return;
    service.completeRedirect().catch((e) => toast(service.authErrorMessage(e), 'error'));
    return service.watchAuth((next) => {
      setUser(next);
      setProfile((current) => (current && current.id === next?.uid ? current : null));
      setProfileError(null);
    });
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    const fail = (error: unknown) => {
      console.error(error);
      if (!cancelled) setProfileError('We could not load your account. Check your connection.');
    };
    setProfileError(null);
    upsertProfile(user)
      .then(() => {
        // The user may have signed out while the upsert was in flight.
        if (!cancelled) unsubscribe = watchProfile(user.uid, setProfile, fail);
      })
      .catch(fail);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [user, attempt]);

  const signIn = useCallback(async () => {
    if (!firebase) return;
    setSigningIn(true);
    try {
      await service.signInWithGoogle();
    } catch (error) {
      toast(service.authErrorMessage(error), 'error');
    } finally {
      setSigningIn(false);
    }
  }, [toast]);

  const signOut = useCallback(async () => {
    try {
      await service.signOut();
    } catch {
      toast('Sign-out failed. Please try again.', 'error');
    }
  }, [toast]);

  const value = useMemo<AuthState>(() => {
    // Never expose a previous user's profile during an account switch.
    const own = user && profile?.id === user.uid ? profile : null;
    const status: AuthState['status'] = !firebase
      ? 'unconfigured'
      : user === undefined || (user && !own && !profileError)
        ? 'loading'
        : user
          ? 'signed-in'
          : 'signed-out';
    return {
      status,
      user: user ?? null,
      profile: own,
      profileError,
      signingIn,
      signIn,
      signOut,
      retryProfile: () => setAttempt((n) => n + 1),
      ...permissionsFor(user ?? null, own?.role ?? null),
    };
  }, [user, profile, profileError, signingIn, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
