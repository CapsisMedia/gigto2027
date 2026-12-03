import { createFileRoute } from "@tanstack/react-router";

/**
 * Stripe webhook endpoint (snapshot events): POST /api/stripe/webhook
 *
 * Verifies Stripe-Signature against STRIPE_WEBHOOK_SECRET on the raw body,
 * records each event id once (re-deliveries are no-ops) and applies:
 * checkout.session.*, charge.refunded, charge.dispute.*, account.updated,
 * transfer.reversed.
 */
async function handle(request: Request): Promise<Response> {
  const s = await import("@/lib/payments/stripe.server");
  const { getSql } = await import("@/lib/db");
  const stripe = s.getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret) return new Response("Stripe is not configured on this site.", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing Stripe-Signature header.", { status: 400 });
  const body = await request.text();
  let event: Awaited<ReturnType<typeof stripe.webhooks.constructEventAsync>>;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, secret);
  } catch {
    return new Response("Invalid signature.", { status: 400 });
  }
  const sql = await getSql();
  const fresh = await sql<{ id: string }>`
    insert into stripe_events (id, type) values (${event.id}, ${event.type}) on conflict (id) do nothing returning id
  `;
  if (fresh.length === 0) return Response.json({ received: true, duplicate: true });
  try {
    const status = await s.handleStripeEvent(event);
    return Response.json({ received: true, status });
  } catch (err) {
    await sql`delete from stripe_events where id = ${event.id}`.catch(() => undefined);
    console.error("[stripe] webhook handling failed:", err instanceof Error ? err.message : err);
    return new Response("Webhook handling failed.", { status: 500 });
  }
}

export const Route = createFileRoute("/api/stripe/webhook")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
