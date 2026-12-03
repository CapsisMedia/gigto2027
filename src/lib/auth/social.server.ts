/**
 * Optional Google / X sign-in using the site owner's own OAuth apps.
 * A provider is enabled only when both its client id and secret are set.
 */
import type { SocialProviderId } from "./social";

const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

export function enabledSocialProviderIds(): SocialProviderId[] {
  const ids: SocialProviderId[] = [];
  if (env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET")) ids.push("google");
  if (env("X_CLIENT_ID") && env("X_CLIENT_SECRET")) ids.push("twitter");
  return ids;
}

export function enabledSocialProviders() {
  const out: {
    google?: { clientId: string; clientSecret: string };
    twitter?: { clientId: string; clientSecret: string };
  } = {};
  const ids = enabledSocialProviderIds();
  if (ids.includes("google")) {
    out.google = { clientId: env("GOOGLE_CLIENT_ID")!, clientSecret: env("GOOGLE_CLIENT_SECRET")! };
  }
  if (ids.includes("twitter")) {
    out.twitter = { clientId: env("X_CLIENT_ID")!, clientSecret: env("X_CLIENT_SECRET")! };
  }
  return out;
}
