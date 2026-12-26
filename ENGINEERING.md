# Engineering notes

## Catalog merge

Three sources, combined by a pure function (`src/api/mergeCatalog.ts`):

| Source | Stored in | Key | Badge |
|---|---|---|---|
| REST API | not stored | `api_<provider>_<id>` | API |
| Admin override | `productOverrides/{key}`, `kind: override` | same as the API product | Overridden |
| Admin store item | `productOverrides/store_*`, `kind: custom` | `store_<uuid>` | Store |
| Seller listing | `sellerProducts/{id}` | `seller_<id>` | Seller |

- An override holds only the fields that differ from the API, so other upstream changes still flow through.
  Deleting it restores the raw API product.
- "Archived" is `hidden: true`. It is a storefront filter, **not secrecy**: these documents are publicly readable.
- Until overrides are confirmed by the server, API products are withheld. Otherwise an outage would show
  archived items and old prices.
- Keys include the provider, so switching providers never applies an override to an unrelated product.
  It also assumes the provider keeps its IDs stable.
- Money is integer cents everywhere.

## RBAC

The rules are the security boundary. Route guards and hidden links are only UX.

- Admin requires all of: the locked email, `email_verified`, the Google provider, **and** `role == 'admin'`
  in `users/{uid}`. A stored `admin` role on any other account grants nothing.
- Users cannot change their own role. The admin can only move other accounts between `client` and `seller`,
  in a batch that must include an append-only `roleAudit` entry.
- Promotion and demotion apply live, because the client subscribes to its own profile. The rules read the
  role on every write, so there is no stale-token window.

**Why custom claims are the gold standard.** A claim set by the Admin SDK (from a Cloud Function or a trusted
script) lives inside the signed ID token. Rules can check it without a document read, several admins need no
email literals or rule redeploys, and clients have no way to write it. The trade-off is that a change takes
effect only when the token refreshes (up to an hour unless you force a refresh or revoke sessions).

## Race conditions and edge cases

| Case | Handling |
|---|---|
| Double click on Pay | A ref blocks a second submit before React re-renders |
| Retry, reload, second tab | Same cart gives the same order ID; create-if-absent transaction; orders are immutable |
| Offline at payment | The transaction fails rather than queueing a write |
| Catalog changes during payment | The order uses the quote captured at submit |
| Items added during payment | Only purchased quantities are removed from the cart |
| Optimistic admin/seller writes | Firestore shows them at once and rolls them back if rules reject |
| Stale admin screen | Rules check the stored role, so an invalid transition is rejected |
| Account switch | Previous profile and order data are never rendered for the new user; the cart is cleared |

Remaining gap: if the server accepted an order but the response was lost, **and** the user then changes the
cart before retrying, the retry creates a second order.

## Known limitations (read these)

1. **Order contents are not trustworthy.** Rules check ownership, shape, the shipping fee and
   `total = subtotal + shipping`, but cannot loop over line items. Someone using the browser console can create
   a `PAID_DEMO` order with any prices.
2. **Stock is not reserved or decremented.** Buyers must not be able to write product documents, so two
   people can buy the last unit.
3. **Demoted sellers' listings stay live**, and nobody can edit or delete them from the app: the seller lost
   access and the admin view is read-only by design. Remove them in the Firebase console, or add an
   admin moderation flag.
4. Catalog, user list (capped at 500) and order history have no pagination. Every visitor reads all listings
   and overrides, which costs Firestore reads as data grows.
5. The redirect sign-in fallback needs `authDomain` to match your hosting domain in browsers that block
   third-party storage. The popup is the reliable path on localhost.
6. No App Check, rate limiting, content moderation or image upload (sellers paste an `https` URL).

## Move to a backend before real money

1. **Price the order on the server** from authoritative product data; never accept client totals.
2. **Reserve and decrement stock** in a server transaction.
3. **Use a payment provider** (server-created payment intent, hosted card fields, idempotency key).
4. **Mark orders paid only from a verified webhook.** Clients should lose `create` on `orders`.
5. Import the API catalog into your own database, so prices do not depend on a third party at runtime.
6. Move roles to custom claims; keep the audit log server-written.
7. Add App Check, rate limits, monitoring and error reporting, backups, and refunds.
8. Handle personal data properly: shipping addresses need a retention and deletion policy.
