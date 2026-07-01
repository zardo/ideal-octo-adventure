// Adventures is a private two-person finance app. Access is restricted to
// these exact Google accounts — enforced at the IdP redirect, in middleware,
// in the OAuth callback, and again by Postgres RLS (defense in depth).
export const ALLOWED_EMAILS = [
  "zardolucas2@gmail.com",
  "adrianehahn@gmail.com",
] as const;

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ALLOWED_EMAILS.includes(email.toLowerCase() as (typeof ALLOWED_EMAILS)[number]);
}
