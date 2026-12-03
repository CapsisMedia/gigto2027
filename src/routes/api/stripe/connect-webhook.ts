import { createFileRoute } from "@tanstack/react-router";

/**
 * Stripe event destination for connected-account changes (Accounts v2 thin
 * events, e.g. v2.core.account[configuration.recipient].capability_status_updated):
 * POST /api/stripe/connect-webhook, signed with STRIPE_CONNECT_WEBHOOK_SECRET.
 * The payload only names the account; we re-read it from Stripe.
 */
async function handle(request: Request): Promise<Response> {
  const s = await import("@/lib/payments/stripe.server");
  const { getSql } = await import("@/lib/db");
  const stripe = s.getStripe();
  const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret) return new Response("Stripe Connect events are not configured on this site.", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing Stripe-Signature header.", { status: 400 });
  const body = await request.text();
  let note: { id: string; type: string; related_object?: { id: string; type?: string } | null };
  try {
    note = (await stripe.parseEventNotificationAsync(body, signature, secret)) as unknown as typeof note;
  } catch {
    return new Response("Invalid signature.", { status: 400 });
  }
  const sql = await getSql();
  const fresh = await sql<{ id: string }>`
    insert into stripe_events (id, type) values (${note.id}, ${note.type}) on conflict (id) do nothing returning id
  `;
  if (fresh.length === 0) return Response.json({ received: true, duplicate: true });
  try {
    const accountId = note.type.startsWith("v2.core.account") ? note.related_object?.id : null;
    if (accountId) await s.refreshPayoutAccountById(accountId);
    return Response.json({ received: true, account: accountId ?? null });
  } catch (err) {
    await sql`delete from stripe_events where id = ${note.id}`.catch(() => undefined);
    console.error("[stripe] connect webhook failed:", err instanceof Error ? err.message : err);
    return new Response("Webhook handling failed.", { status: 500 });
  }
}

export const Route = createFileRoute("/api/stripe/connect-webhook")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
