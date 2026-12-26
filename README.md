# Demo Shop

E-commerce MVP built with Vite, React, strict TypeScript, Tailwind, Firebase Auth (Google only) and Cloud Firestore.
Payments are simulated. **No real money is ever charged.**

Requires Node 22.12 or newer.

## Quick start A: local emulators (no Firebase project)

Needs Java 21+ for the Firestore emulator. The first run downloads the Firebase CLI and emulator.

```bash
npm install
cp .env.example .env.local     # then set VITE_USE_EMULATORS=true
npm run emulators              # terminal 1
npm run dev                    # terminal 2, http://localhost:5173
```

The emulator's Google popup lets you invent accounts. Create `mrsahargames0@gmail.com` to get the admin panel.
Emulator data is lost when you stop it.

## Quick start B: a real Firebase project

1. In the [Firebase console](https://console.firebase.google.com), create a project and add a **Web app**.
2. **Authentication > Sign-in method:** enable **Google** only.
3. **Firestore Database:** create it in production mode.
4. `cp .env.example .env.local` and fill in the four `VITE_FIREBASE_*` values.
5. Deploy the rules. The app will not work correctly without this step.

```bash
npm install
npx firebase-tools@16 login
npm run deploy:rules -- --project YOUR_PROJECT_ID
npm run dev
```

To host it: `npm run build && npx firebase-tools@16 deploy --only hosting --project YOUR_PROJECT_ID`.
Add any custom domain under **Authentication > Settings > Authorized domains**.

Without any Firebase values the app still starts, as a browse-only catalog.

## Try the roles

1. Sign in with a second Google account (it becomes `client`).
2. Sign in as `mrsahargames0@gmail.com`, open **Admin > Users & roles** and promote that account.
3. Sign back in as the second account: **My products** appears.

A user must have signed in once before they can be promoted.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck and production build |
| `npm run preview` | Serve the build |
| `npm test` | Unit tests (merge, money, cart, idempotency, RBAC) |
| `npm run test:rules` | Firestore rules tests (needs Java 21+) |

## Layout

```
src/app        providers, routing, catalog and cart state
src/auth       Google sign-in, profile upsert, auth context
src/rbac       admin email, permissions, route guard
src/api        REST adapters, merge logic, form schemas
src/payments   cart reducer, pricing, demo gateway, idempotency, checkout hook
src/firestore  the only place that reads or writes Firestore, with Zod validation
src/pages      /, /orders, /profile, /seller/products, /admin
src/components shared UI
tests/rules    security rules tests
```

To swap the catalog, set `VITE_CATALOG_PROVIDER` / `VITE_CATALOG_URL`. For a new response shape, add a parser
in `src/api/adapters.ts`.

To change the admin, edit both `src/rbac/constants.ts` and `firestore.rules`, then redeploy the rules.
A unit test fails if the two differ.

Read [ENGINEERING.md](./ENGINEERING.md) before putting this in front of real users.
