import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { ORDER_ID_RE } from "./stripe-core";

export type OrderPaymentView = {
  /** Card payment with a hold can be started for this order now. */
  canPay: boolean;
  /** Why card payment is not available (null when it is). */
  blockedReason: string | null;
  amountCents: number;
  priceCents: number;
  feeCents: number;
  sellerCents: number;
  currency: string;
  status: string; // unpaid | pending | paid | failed | expired | review | refunded
  payoutState: string;
  disputeStatus: string | null;
  lastError: string | null;
  role: "buyer" | "seller" | "operator";
};

function validateOrderId(input: { orderId: string }) {
  const orderId = typeof input?.orderId === "string" ? input.orderId : "";
  if (!ORDER_ID_RE.test(orderId)) throw new Error("Unknown order.");
  return { orderId };
}

export const getOrderPayment = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(validateOrderId)
  .handler(async ({ context, data }): Promise<OrderPaymentView> => {
    const s = await import("./stripe.server");
    const { loadSite } = await import("@/lib/market/site.server");
    const order = await s.getOrderRow(data.orderId);
    const { operatorId } = await loadSite();
    const role = order?.buyer_id === context.userId ? "buyer" : order?.seller_id === context.userId ? "seller" : operatorId === context.userId ? "operator" : null;
    if (!order || !role) throw new Error("Unknown order.");
    let p = await s.paymentForOrder(order.id);
    if (p?.status === "pending") {
      await s.syncPendingPayment(p);
      p = await s.paymentForOrder(order.id);
    }
    const blockedReason = p && ["paid", "refunded", "review"].includes(p.status) ? null : await s.cardBlockedReason(order);
    return {
      canPay: role === "buyer" && !blockedReason && !(p && ["paid", "refunded", "review"].includes(p.status)),
      blockedReason,
      amountCents: order.price_cents + order.fee_cents,
      priceCents: order.price_cents,
      feeCents: order.fee_cents,
      sellerCents: order.price_cents - order.commission_cents,
      currency: p?.currency ?? "usd",
      status: p?.status ?? "unpaid",
      payoutState: p?.payout_state ?? "none",
      disputeStatus: p?.stripe_dispute_status ?? null,
      lastError: role === "buyer" ? null : (p?.last_error ?? null),
      role,
    };
  });

export const startCardCheckout = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(validateOrderId)
  .handler(async ({ context, data }) => (await import("./stripe.server")).createCheckout(context.userId, data.orderId));

export type PayoutAccountView = {
  stripeEnabled: boolean;
  hasAccount: boolean;
  ready: boolean;
  transfersStatus: string | null;
  requirementsDue: number;
};

export const getPayoutAccountFn = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PayoutAccountView> => {
    const s = await import("./stripe.server");
    const row = s.stripeConfigured() ? await s.refreshPayoutAccount(context.userId) : await s.getPayoutAccount(context.userId);
    return {
      stripeEnabled: s.stripeConfigured(),
      hasAccount: Boolean(row),
      ready: s.payoutReady(row),
      transfersStatus: row?.transfers_status ?? null,
      requirementsDue: row?.requirements_due ?? 0,
    };
  });

export const startPayoutOnboardingFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./stripe.server")).startPayoutOnboarding(context.userId));

export const payoutDashboardFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => (await import("./stripe.server")).payoutDashboardLink(context.userId));

/** Stripe / email status for the admin desk. */
export const getPaymentSetup = createServerFn({ method: "GET" }).handler(async () => {
  const s = await import("./stripe.server");
  const { emailConfigured } = await import("@/lib/email/mailer.server");
  return {
    cardEnabled: s.stripeConfigured(),
    webhookEnabled: s.webhookConfigured(),
    connectWebhookEnabled: s.connectWebhookConfigured(),
    webhookUrl: `${s.siteOrigin()}/api/stripe/webhook`,
    connectWebhookUrl: `${s.siteOrigin()}/api/stripe/connect-webhook`,
    emailEnabled: emailConfigured(),
  };
});
