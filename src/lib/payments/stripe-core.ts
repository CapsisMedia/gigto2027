/**
 * Pure payment logic (no Stripe SDK, no database) so it can be unit-tested.
 *
 * Money model (unchanged from the app's fee settings):
 *   buyer pays     = package price + buyer fee   (buyerFeePct, whole dollars via feeFor)
 *   freelancer gets = package price − commission (commissionPct, whole dollars via feeFor)
 *   platform keeps  = buyer fee + commission
 * Charged in USD, the currency the site shows.
 *
 * Hold and payout (Stripe Connect, separate charges and transfers): the buyer's
 * card payment settles in the platform's Stripe balance and is HELD there. When
 * the buyer approves the delivery, the platform creates a Transfer of the
 * freelancer's share to the freelancer's connected account.
 */
import { blankOps, feeFor } from "../ops.ts";

export const CURRENCY = "usd";

export type PaymentStatus = "pending" | "paid" | "failed" | "expired" | "review" | "refunded";

/**
 * Where the freelancer's share is.
 * none            – nothing paid yet
 * held            – buyer paid; money held on the platform until the buyer approves
 * blocked         – held, and payout is blocked by an open dispute, a Stripe dispute or a partial refund
 * awaiting_seller – buyer approved, but the freelancer's payout account cannot receive transfers yet
 * releasing       – transfer being created (short-lived lock)
 * released        – transferred to the freelancer
 * refunded        – refunded to the buyer before any payout
 * reversed        – transfer was reversed back to the platform (then refunded)
 */
export type PayoutState =
  | "none"
  | "held"
  | "blocked"
  | "awaiting_seller"
  | "releasing"
  | "released"
  | "refunded"
  | "reversed";

export const DEFAULT_FEE_PCT = blankOps().buyerFeePct;
export const DEFAULT_COMMISSION_PCT = blankOps().commissionPct;

export function clampPct(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, n));
}

export type OrderAmounts = {
  priceCents: number;
  feeCents: number;
  commissionCents: number;
  sellerCents: number;
  amountCents: number;
};

/** Price an order from a package price in whole dollars and the site's fee settings. */
export function priceOrder(price: number, buyerFeePct: number, commissionPct: number): OrderAmounts | null {
  if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) return null;
  const whole = Math.round(price);
  const fee = feeFor(whole, clampPct(buyerFeePct, DEFAULT_FEE_PCT));
  const commission = Math.min(whole, feeFor(whole, clampPct(commissionPct, DEFAULT_COMMISSION_PCT)));
  return {
    priceCents: whole * 100,
    feeCents: fee * 100,
    commissionCents: commission * 100,
    sellerCents: (whole - commission) * 100,
    amountCents: (whole + fee) * 100,
  };
}

export const ORDER_ID_RE = /^ord-[A-Za-z0-9-]{1,80}$/;

// ── Connect payout account readiness (Accounts v2) ─────────────────────────

export type AccountLike = {
  configuration?: {
    recipient?: {
      capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string } | null } | null } | null;
    } | null;
  } | null;
  requirements?: {
    entries?: Array<{ awaiting_action_from?: string; minimum_deadline?: { status?: string } }> | null;
  } | null;
};

/** Transfer capability status and the number of requirements the freelancer still has to provide. */
export function accountReadiness(account: AccountLike): {
  transfersStatus: string;
  requirementsDue: number;
  ready: boolean;
} {
  const transfersStatus =
    account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status ?? "pending";
  const requirementsDue = (account.requirements?.entries ?? []).filter(
    (e) =>
      e.awaiting_action_from !== "stripe" &&
      (e.minimum_deadline?.status === "currently_due" || e.minimum_deadline?.status === "past_due"),
  ).length;
  return { transfersStatus, requirementsDue, ready: transfersStatus === "active" && requirementsDue === 0 };
}

// ── Checkout Session events ───────────────────────────────────────────────

export type SessionLike = {
  id: string;
  payment_status?: string | null;
  status?: string | null;
  amount_total?: number | null;
  currency?: string | null;
  payment_intent?: string | { id: string } | null;
  metadata?: Record<string, string> | null;
};

export type Transition = {
  sessionId: string;
  paymentId: string | null;
  status: "paid" | "failed" | "expired";
  amountTotal: number | null;
  currency: string | null;
  paymentIntent: string | null;
};

function intentId(pi: SessionLike["payment_intent"]): string | null {
  if (!pi) return null;
  return typeof pi === "string" ? pi : pi.id;
}

export function transitionFromSession(session: SessionLike, eventType?: string): Transition | null {
  const base = {
    sessionId: session.id,
    paymentId: session.metadata?.payment_id ?? null,
    amountTotal: session.amount_total ?? null,
    currency: session.currency ?? null,
    paymentIntent: intentId(session.payment_intent),
  };
  if (eventType === "checkout.session.async_payment_failed") return { ...base, status: "failed" };
  if (eventType === "checkout.session.expired" || session.status === "expired") {
    return { ...base, status: "expired" };
  }
  if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
    return { ...base, status: "paid" };
  }
  return null;
}

export const SESSION_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
]);

export function transitionFromEvent(event: { type: string; data: { object: unknown } }): Transition | null {
  if (!SESSION_EVENTS.has(event.type)) return null;
  const session = event.data.object as SessionLike;
  if (!session || typeof session.id !== "string") return null;
  return transitionFromSession(session, event.type);
}

/** A "paid" event whose amount or currency differs from what we charged is parked for review. */
export function resolveStatus(
  t: Transition,
  expected: { amountCents: number; currency: string },
): PaymentStatus {
  if (t.status !== "paid") return t.status;
  if (t.amountTotal !== expected.amountCents) return "review";
  if ((t.currency ?? "").toLowerCase() !== expected.currency.toLowerCase()) return "review";
  return "paid";
}

/** Payout state right after the money arrives. */
export function payoutStateOnPaid(blockers: { appDisputeOpen: boolean; stripeDisputeOpen: boolean }): PayoutState {
  return blockers.appDisputeOpen || blockers.stripeDisputeOpen ? "blocked" : "held";
}

// ── Release / refund decisions ─────────────────────────────────────────────

export type ReleaseInput = {
  paymentStatus: PaymentStatus | null;
  payoutState: PayoutState;
  orderStatus: string;
  appDisputeOpen: boolean;
  stripeDisputeStatus: string | null;
  refundedCents: number;
  sellerReady: boolean;
};

export type ReleaseDecision =
  | { action: "transfer" }
  | { action: "wait_seller" }
  | { action: "block"; reason: string }
  | { action: "none"; reason: string };

const OPEN_STRIPE_DISPUTE = new Set([
  "warning_needs_response",
  "warning_under_review",
  "needs_response",
  "under_review",
]);

export function stripeDisputeOpen(status: string | null): boolean {
  return status != null && (OPEN_STRIPE_DISPUTE.has(status) || status === "lost");
}

/** Whether the freelancer's share may be transferred now. */
export function decideRelease(i: ReleaseInput): ReleaseDecision {
  if (i.paymentStatus !== "paid") return { action: "none", reason: "not paid by card" };
  if (!["held", "blocked", "awaiting_seller"].includes(i.payoutState)) {
    return { action: "none", reason: `payout is ${i.payoutState}` };
  }
  if (i.orderStatus !== "Completed") return { action: "none", reason: "buyer has not approved the delivery" };
  if (i.appDisputeOpen) return { action: "block", reason: "an open dispute on the order" };
  if (stripeDisputeOpen(i.stripeDisputeStatus)) return { action: "block", reason: "a card dispute with the bank" };
  if (i.refundedCents > 0) return { action: "block", reason: "part of the payment was refunded" };
  if (!i.sellerReady) return { action: "wait_seller" };
  return { action: "transfer" };
}

export type RefundPlan =
  | { ok: true; reverseTransfer: boolean; refundCents: number }
  | { ok: false; reason: string };

/** What a full refund of a card-paid order needs. */
export function planRefund(p: {
  paymentStatus: PaymentStatus | null;
  payoutState: PayoutState;
  amountCents: number;
  refundedCents: number;
  transferId: string | null;
}): RefundPlan {
  if (p.paymentStatus === "refunded") return { ok: false, reason: "already refunded" };
  if (p.paymentStatus !== "paid") return { ok: false, reason: "not paid by card" };
  if (p.payoutState === "releasing") return { ok: false, reason: "a payout is being created; try again in a minute" };
  const refundCents = p.amountCents - p.refundedCents;
  if (refundCents <= 0) return { ok: false, reason: "nothing left to refund" };
  return { ok: true, reverseTransfer: p.payoutState === "released" && Boolean(p.transferId), refundCents };
}

/** Payout state after Stripe reports a refund on the charge. */
export function payoutStateAfterRefund(
  current: PayoutState,
  full: boolean,
): PayoutState {
  if (current === "released" || current === "reversed") return current;
  return full ? "refunded" : "blocked";
}

/** Payout state after a Stripe dispute changes. */
export function payoutStateAfterDispute(current: PayoutState, disputeStatus: string): PayoutState {
  if (["released", "reversed", "refunded", "none"].includes(current)) return current;
  if (disputeStatus === "lost") return "refunded";
  if (disputeStatus === "won" || disputeStatus === "warning_closed") {
    return current === "blocked" ? "held" : current;
  }
  return "blocked";
}
