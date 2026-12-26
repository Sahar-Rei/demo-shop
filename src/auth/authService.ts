import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { requireFirebase } from '../firestore/firebase';
import type { AuthIdentity } from '../firestore/users';

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

const toIdentity = (user: User): AuthIdentity => ({
  uid: user.uid,
  email: user.email,
  emailVerified: user.emailVerified,
  displayName: user.displayName,
  photoURL: user.photoURL,
  providerIds: user.providerData.map((p) => p.providerId),
});

export function watchAuth(next: (user: AuthIdentity | null) => void): () => void {
  return onAuthStateChanged(requireFirebase().auth, (user) => next(user ? toIdentity(user) : null));
}

const messages: Record<string, string> = {
  'auth/unauthorized-domain':
    'This domain is not authorised. Add it in Firebase Console > Authentication > Settings.',
  'auth/operation-not-allowed': 'Google sign-in is disabled for this Firebase project.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
};

export const authErrorMessage = (error: unknown): string =>
  (error instanceof FirebaseError && messages[error.code]) || 'Sign-in failed. Please try again.';

/** Popup first; full-page redirect if the browser cannot open one. */
export async function signInWithGoogle(): Promise<void> {
  const { auth } = requireFirebase();
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

/** Surfaces errors from a redirect sign-in after the page reloads. */
export const completeRedirect = (): Promise<unknown> => getRedirectResult(requireFirebase().auth);

export const signOut = (): Promise<void> => firebaseSignOut(requireFirebase().auth);
