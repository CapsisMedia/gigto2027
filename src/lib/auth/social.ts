/** Social sign-in providers this app knows how to show (client-safe module). */
export type SocialProviderId = "google" | "twitter";

export const SOCIAL_LABELS: Record<SocialProviderId, string> = {
  google: "Google",
  twitter: "X",
};
