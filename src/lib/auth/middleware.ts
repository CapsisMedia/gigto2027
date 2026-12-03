import { createMiddleware } from "@tanstack/react-start";

/**
 * Auth middleware for server functions: resolves the caller's verified user id
 * from the session cookie and rejects cross-site scripted requests.
 *
 *   export const listThings = createServerFn({ method: "GET" })
 *     .middleware([authMiddleware])
 *     .handler(async ({ context }) => ... context.userId ...);
 */
export const authMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  // Only `*.server` modules here so server code never ships to the browser.
  const { assertSameSiteRequest } = await import("./isolation.server");
  const { requireUserId } = await import("./verify.server");
  assertSameSiteRequest();
  const userId = await requireUserId();
  return next({ context: { userId } });
});
