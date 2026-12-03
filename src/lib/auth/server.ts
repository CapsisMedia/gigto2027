/**
 * Better Auth for this app (server-only).
 *
 * Runs at same-origin `/api/auth/*` and stores users and sessions in the app's
 * own Postgres (`DATABASE_URL`), or in the in-memory PGLite fallback when no
 * database is configured (local trial only — data vanishes on restart).
 *
 * Sign-in methods:
 *   - Email + password: always on (see `./email-password`).
 *   - Google: on when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
 *   - X (Twitter): on when X_CLIENT_ID and X_CLIENT_SECRET are set.
 *   Redirect URI to register with Google / X:
 *     <BETTER_AUTH_URL>/api/auth/callback/google
 *     <BETTER_AUTH_URL>/api/auth/callback/twitter
 */
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getCookie } from "@tanstack/react-start/server";
import { Pool } from "pg";
import { ensureDbReady, getPglite } from "../db";
import { emailAndPasswordEnabled } from "./email-password";
import { pgliteDialect } from "./pglite-dialect";
import { enabledSocialProviders } from "./social.server";

void ensureDbReady();

const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

/** `VITE_AUTH_ENABLED=false` turns sign-in off (single shared dev user, no database only). */
const authDisabled = env("VITE_AUTH_ENABLED") === "false";
export const authConfigured = !authDisabled;

const explicitBaseURL = env("BETTER_AUTH_URL")?.replace(/\/+$/, "");
const LOCAL_DEV_ORIGINS = ["http://localhost:8080", "http://127.0.0.1:8080", "http://[::1]:8080"];

const baseURL = explicitBaseURL ?? "http://localhost:8080";
const trustedOrigins = [baseURL, ...LOCAL_DEV_ORIGINS];

/**
 * Cookies are `__Host-` prefixed and Secure whenever the site runs on HTTPS
 * (every real deployment). The only exception is a plain-http origin on the
 * loopback interface (localhost / 127.0.0.1 / ::1), used for local trials;
 * any other http origin still gets Secure cookies, so a public site served
 * without TLS will not keep people signed in.
 */
function isLoopbackHttp(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}
const secureCookies = !isLoopbackHttp(baseURL);
const cookiePrefix = secureCookies ? "__Host-gigtodo" : "gigtodo";

/** Session token cookie name. */
export const SESSION_TOKEN_COOKIE = `${cookiePrefix}.session_token`;

const globalAuthRef = globalThis as typeof globalThis & { __gigtodoDevSecret__?: string };
function authSecret(): string {
  const configured = env("BETTER_AUTH_SECRET");
  if (configured) return configured;
  if (env("DATABASE_URL")) {
    throw new Error("BETTER_AUTH_SECRET must be set when DATABASE_URL is set (see INSTALL.md).");
  }
  // In-memory trial only: a per-process secret (sessions end on restart anyway).
  globalAuthRef.__gigtodoDevSecret__ ??= randomBytes(32).toString("hex");
  return globalAuthRef.__gigtodoDevSecret__;
}

const databaseUrl = env("DATABASE_URL");
const database = databaseUrl
  ? new Pool({ connectionString: databaseUrl })
  : { dialect: pgliteDialect(() => getPglite()), type: "postgres" as const };

export const auth = betterAuth({
  baseURL,
  secret: authSecret(),
  database,
  trustedOrigins,
  socialProviders: enabledSocialProviders(),
  account: {
    encryptOAuthTokens: true,
  },
  session: { cookieCache: { enabled: true, maxAge: 300 } },
  ...(emailAndPasswordEnabled ? { emailAndPassword: { enabled: true } } : {}),
  advanced: {
    useSecureCookies: false,
    defaultCookieAttributes: { secure: secureCookies, sameSite: "lax", path: "/" },
    cookies: {
      session_token: { name: SESSION_TOKEN_COOKIE },
      session_data: { name: `${cookiePrefix}.session_data` },
      account_data: { name: `${cookiePrefix}.account_data` },
      dont_remember: { name: `${cookiePrefix}.dont_remember` },
    },
  },
  // Bridges Better Auth's Set-Cookie into TanStack Start responses. Keep last.
  plugins: [tanstackStartCookies()],
});

export function readSessionToken(): string | null {
  return getCookie(SESSION_TOKEN_COOKIE) ?? null;
}
