import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined);

const schema = z.object({
  VITE_FIREBASE_API_KEY: optional,
  VITE_FIREBASE_AUTH_DOMAIN: optional,
  VITE_FIREBASE_PROJECT_ID: optional,
  VITE_FIREBASE_APP_ID: optional,
  VITE_CATALOG_PROVIDER: z.enum(['dummyjson', 'fakestore']).or(z.literal('')).optional(),
  VITE_CATALOG_URL: optional,
  VITE_USE_EMULATORS: z.enum(['true', 'false']).or(z.literal('')).optional(),
});

const raw = schema.parse(import.meta.env);

const useEmulators = raw.VITE_USE_EMULATORS === 'true';

const fromEnv =
  raw.VITE_FIREBASE_API_KEY &&
  raw.VITE_FIREBASE_AUTH_DOMAIN &&
  raw.VITE_FIREBASE_PROJECT_ID &&
  raw.VITE_FIREBASE_APP_ID
    ? {
        apiKey: raw.VITE_FIREBASE_API_KEY,
        authDomain: raw.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: raw.VITE_FIREBASE_PROJECT_ID,
        appId: raw.VITE_FIREBASE_APP_ID,
      }
    : null;

/** The emulators accept any identifiers, so no real project is needed. */
const emulatorConfig = {
  apiKey: 'demo-key',
  authDomain: 'demo-shop.firebaseapp.com',
  projectId: 'demo-shop',
  appId: 'demo-app',
};

export const env = {
  firebase: useEmulators ? emulatorConfig : fromEnv,
  useEmulators,
  catalogProvider: raw.VITE_CATALOG_PROVIDER || 'dummyjson',
  catalogUrl: raw.VITE_CATALOG_URL,
} as const;
