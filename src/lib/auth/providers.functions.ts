import { createServerFn } from "@tanstack/react-start";
import type { SocialProviderId } from "./social";

/** Which optional social sign-in buttons to render (configured via env on the server). */
export const getSocialProviders = createServerFn({ method: "GET" }).handler(
  async (): Promise<SocialProviderId[]> => {
    const { enabledSocialProviderIds } = await import("./social.server");
    return enabledSocialProviderIds();
  },
);
