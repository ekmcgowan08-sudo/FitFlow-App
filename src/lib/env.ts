// Single source of truth for auth-related configuration. Fails at import
// time (process startup) if a required secret is missing, rather than
// falling back to an insecure default at request time.

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const JWT_ACCESS_SECRET = requireEnv("JWT_ACCESS_SECRET");

// HMAC pepper used to hash refresh tokens before they're stored in
// RefreshToken.tokenHash. Kept separate from JWT_ACCESS_SECRET so
// rotating one never invalidates the other.
export const REFRESH_TOKEN_PEPPER = requireEnv("REFRESH_TOKEN_PEPPER");

export const JWT_ISSUER = process.env.JWT_ISSUER ?? "fitflow-suite";
export const JWT_AUDIENCE = process.env.JWT_AUDIENCE ?? "fitflow-suite-api";

// Comma-separated browser origins allowed to call this API with
// credentials (the web dashboard in web/, plus any deployment of it) —
// see src/lib/cors.ts. Empty/unset means "no browser origin is
// allowed," not "allow everything": this API is Bearer-token
// authenticated (no cookies), so a same-origin default would silently
// break every non-browser client (mobile apps, curl, server-to-server)
// that never sends an Origin header in the first place — cors() only
// ever applies to requests that do.
export const CORS_ALLOWED_ORIGINS = (process.env.CORS_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

// Where the password-reset email's link points — the web dashboard's own
// /reset-password page (web/src/pages/ResetPasswordPage.tsx), not an
// API route; this server only mints the token and appends it as
// ?token=... (see auth.routes.ts's /auth/request-password-reset). Kept
// as its own var rather than derived from CORS_ALLOWED_ORIGINS[0]: that
// list can hold several legitimate origins (a deployed dashboard and a
// local dev one during testing, say) in no particular order, and the
// one real mail recipients should land on needs to be an explicit
// choice, not whichever happens to sort first.
export const PASSWORD_RESET_URL_BASE = process.env.PASSWORD_RESET_URL_BASE ?? "http://localhost:5173/reset-password";

// NEVER set this in production. /auth/request-password-reset always
// returns a bodyless 204 regardless of whether the email has an
// account (see its own comment on why) - except when this flag is on,
// where it also returns the freshly-minted reset token in the response
// body. The plaintext token exists only for the single moment between
// being generated and being handed to sendPasswordResetEmail (only its
// HMAC is ever persisted — see password-reset.service.ts), so without
// this there would be no way for an automated test to retrieve a real,
// usable token short of actually receiving an email. CI's e2e job sets
// this (.github/workflows/ci.yml); production is unaffected by leaving
// it unset — same pattern as REGISTER_RATE_LIMIT_MAX.
export const ENABLE_TEST_ONLY_ENDPOINTS = process.env.ENABLE_TEST_ONLY_ENDPOINTS === "true";
