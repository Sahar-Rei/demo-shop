import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { env } from '../app/env';

interface Services {
  auth: Auth;
  db: Firestore;
}

function init(): Services | null {
  if (!env.firebase) return null;
  const app = initializeApp(env.firebase);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (env.useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return { auth, db };
}

/** null when Firebase is not configured: the store is then browse-only. */
export const firebase = init();

export function requireFirebase(): Services {
  if (!firebase) throw new Error('Firebase is not configured. See .env.example.');
  return firebase;
}
