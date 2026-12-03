import { createAuthClient } from "better-auth/react";
import type { SocialProviderId } from "./social";

/**
 * Better Auth client (browser-side). Talks to this app's own `/api/auth/*`;
 * the session rides an HttpOnly cookie.
 */
export const authClient = createAuthClient();

/** Sign-in UI is shown unless `VITE_AUTH_ENABLED` is exactly "false". */
export const authEnabled = import.meta.env.VITE_AUTH_ENABLED !== "false";

/** Start Google / X sign-in (full-page redirect). Only offered when configured on the server. */
export async function signIn(
  provider: SocialProviderId,
  opts: { callbackURL?: string; errorCallbackURL?: string } = {},
): Promise<void> {
  const { data, error } = await authClient.signIn.social({
    provider,
    callbackURL: opts.callbackURL ?? "/",
    errorCallbackURL: opts.errorCallbackURL ?? "/login",
  });
  if (error) throw new Error(error.message ?? "Sign-in failed");
  if (data?.url) window.location.href = data.url;
}

/** Sign out of this app, then redirect. Rejects if the server does not confirm. */
export async function signOut(redirectTo = "/"): Promise<void> {
  const { error } = await authClient.signOut();
  if (error) throw new Error(error.message ?? "Sign-out failed");
  window.location.href = redirectTo;
}
