/**
 * The only account that may hold admin privileges.
 * MUST stay identical to the literal in firestore.rules (a unit test checks this).
 * Deliberately not an env var: a client env var cannot reconfigure the rules.
 */
export const ADMIN_EMAIL = 'mrsahargames0@gmail.com';

export const ROLES = ['client', 'seller', 'admin'] as const;
export type Role = (typeof ROLES)[number];
