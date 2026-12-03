/**
 * Stripe wiring (server-only): card payments held on the platform until the
 * buyer approves the delivery, then a Transfer to the freelancer's connected
 * account (Stripe Connect, Accounts v2, separate charges and transfers).
 *
 * Off unless STRIPE_SECRET_KEY is set. Webhooks: STRIPE_WEBHOOK_SECRET
 * (snapshot events, /api/stripe/webhook) and STRIPE_CONNECT_WEBHOOK_SECRET
 * (account thin events, /api/stripe/connect-webhook).
 */
import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { getSql } from "@/lib/db";
import { loadSite } from "@/lib/market/site.server";
import { notify, siteOrigin } from "@/lib/market/notify.server";
import {
  CURRENCY,
  accountReadiness,
  decideRelease,
  payoutStateAfterDispute,
  payoutStateAfterRefund,
  payoutStateOnPaid,
  planRefund,
  resolveStatus,
  stripeDisputeOpen,
  transitionFromEvent,
  transitionFromSession,
  type AccountLike,
  type PaymentStatus,
  type PayoutState,
  type Transition,
} from "./stripe-core";

export { siteOrigin };

const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

export function stripeConfigured(): boolean {
  return Boolean(env("STRIPE_SECRET_KEY"));
}
export function webhookConfigured(): boolean {
  return Boolean(env("STRIPE_WEBHOOK_SECRET"));
}
export function connectWebhookConfigured(): boolean {
  return Boolean(env("STRIPE_CONNECT_WEBHOOK_SECRET"));
}

const globalRef = globalThis as typeof globalThis & { __gigtodoStripe__?: Stripe };

/** One client per process. STRIPE_API_BASE points at a local API mock in automated tests only. */
export function getStripe(): Stripe | null {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) return null;
  if (!globalRef.__gigtodoStripe__) {
    const opts: Stripe.StripeConfig = { appInfo: { name: "Gig To Do" }, maxNetworkRetries: 2 };
    const base = env("STRIPE_API_BASE");
    if (base) {
      const u = new URL(base);
      opts.host = u.hostname;
      opts.port = Number(u.port || (u.protocol === "https:" ? 443 : 80));
      opts.protocol = u.protocol === "https:" ? "https" : "http";
    }
    globalRef.__gigtodoStripe__ = new Stripe(key, opts);
  }
  return globalRef.__gigtodoStripe__;
}

function requireStripe(): Stripe {
  const s = getStripe();
  if (!s) throw new Error("Card payments are not configured on this site.");
  return s;
}

function stripeMessage(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message).slice(0, 300);
  return "Stripe request failed";
}

// ── Freelancer payout accounts ──────────────────────────────────────────────

export type PayoutAccountRow = {
  user_id: string;
  stripe_account_id: string;
  transfers_status: string;
  requirements_due: number;
};

export async function getPayoutAccount(userId: string): Promise<PayoutAccountRow | null> {
  const sql = await getSql();
  const rows = await sql<PayoutAccountRow>`
    select user_id, stripe_account_id, transfers_status, requirements_due from payout_accounts where user_id = ${userId}
  `;
  return rows[0] ?? null;
}

export function payoutReady(row: PayoutAccountRow | null): boolean {
  return Boolean(row && row.transfers_status === "active" && row.requirements_due === 0);
}

const ACCOUNT_INCLUDE = ["configuration.recipient", "requirements"] as const;

/** Re-read the connected account from Stripe and store its readiness. */
export async function refreshPayoutAccountById(accountId: string): Promise<PayoutAccountRow | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const sql = await getSql();
  const account = await stripe.v2.core.accounts.retrieve(accountId, { include: [...ACCOUNT_INCLUDE] });
  const r = accountReadiness(account as unknown as AccountLike);
  const rows = await sql<PayoutAccountRow & { was: string }>`
    update payout_accounts set transfers_status = ${r.transfersStatus}, requirements_due = ${r.requirementsDue}, updated_at = now()
    where stripe_account_id = ${accountId}
    returning user_id, stripe_account_id, transfers_status, requirements_due
  `;
  const row = rows[0] ?? null;
  if (row && r.ready) await releaseWaitingForSeller(row.user_id);
  return row;
}

export async function refreshPayoutAccount(userId: string): Promise<PayoutAccountRow | null> {
  const row = await getPayoutAccount(userId);
  if (!row) return null;
  try {
    return (await refreshPayoutAccountById(row.stripe_account_id)) ?? row;
  } catch (err) {
    console.error("[stripe] account refresh failed:", stripeMessage(err));
    return row;
  }
}

/** Create the freelancer's connected account if needed and return a Stripe onboarding link. */
export async function startPayoutOnboarding(userId: string): Promise<{ url: string }> {
  const stripe = requireStripe();
  const sql = await getSql();
  let row = await getPayoutAccount(userId);
  if (!row) {
    const users = await sql<{ email: string; name: string }>`select email, name from "user" where id = ${userId}`;
    const profile = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${userId}`;
    const account = await stripe.v2.core.accounts.create(
      {
        contact_email: users[0]?.email,
        display_name: (profile[0]?.display_name ?? users[0]?.name ?? "Freelancer").slice(0, 100),
        dashboard: "express",
        defaults: {
          currency: CURRENCY,
          responsibilities: { fees_collector: "application", losses_collector: "application" },
        },
        configuration: {
          recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
        },
        include: [...ACCOUNT_INCLUDE],
        metadata: { user_id: userId },
      },
      { idempotencyKey: `gigtodo-account-${userId}` },
    );
    const r = accountReadiness(account as unknown as AccountLike);
    await sql`
      insert into payout_accounts (user_id, stripe_account_id, transfers_status, requirements_due)
      values (${userId}, ${account.id}, ${r.transfersStatus}, ${r.requirementsDue})
      on conflict (user_id) do nothing
    `;
    row = await getPayoutAccount(userId);
    if (!row) throw new Error("Could not save the payout account.");
  }
  const origin = siteOrigin();
  const link = await stripe.v2.core.accountLinks.create({
    account: row.stripe_account_id,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        refresh_url: `${origin}/account?payouts=refresh`,
        return_url: `${origin}/account?payouts=return`,
      },
    },
  });
  return { url: link.url };
}

/** Link to the freelancer's Stripe Express dashboard (payout history, bank details). */
export async function payoutDashboardLink(userId: string): Promise<{ url: string }> {
  const stripe = requireStripe();
  const row = await getPayoutAccount(userId);
  if (!row) throw new Error("Set up payouts first.");
  const link = await stripe.v2.core.accountLinks.create({
    account: row.stripe_account_id,
    use_case: { type: "account_dashboard", account_dashboard: { refresh_url: `${siteOrigin()}/account?payouts=refresh` } },
  });
  return { url: link.url };
}

// ── Payments on orders ──────────────────────────────────────────────────────

export type PaymentRow = {
  id: string;
  user_id: string;
  order_id: string;
  seller_id: string | null;
  seller_account_id: string | null;
  amount_cents: number;
  price_cents: number;
  fee_cents: number;
  seller_amount_cents: number | null;
  commission_cents: number;
  currency: string;
  status: PaymentStatus;
  payout_state: PayoutState;
  attempts: number;
  stripe_session_id: string | null;
  stripe_payment_intent: string | null;
  charge_id: string | null;
  transfer_id: string | null;
  refund_id: string | null;
  refunded_cents: number;
  stripe_dispute_id: string | null;
  stripe_dispute_status: string | null;
  last_error: string | null;
  paid_at: string | null;
};

const PAYMENT_COLS = `id, user_id, order_id, seller_id, seller_account_id, amount_cents, price_cents, fee_cents,
  seller_amount_cents, commission_cents, currency, status, payout_state, attempts, stripe_session_id,
  stripe_payment_intent, charge_id, transfer_id, refund_id, refunded_cents, stripe_dispute_id,
  stripe_dispute_status, last_error, paid_at::text as paid_at`;

export async function paymentForOrder(orderId: string): Promise<PaymentRow | null> {
  const sql = await getSql();
  const rows = await sql.query<PaymentRow>(`select ${PAYMENT_COLS} from payments where order_id = $1`, [orderId]);
  return rows[0] ?? null;
}

async function paymentWhere(clause: string, params: unknown[]): Promise<PaymentRow | null> {
  const sql = await getSql();
  const rows = await sql.query<PaymentRow>(`select ${PAYMENT_COLS} from payments where ${clause} limit 1`, params);
  return rows[0] ?? null;
}

export type OrderRow = {
  id: string;
  buyer_id: string;
  seller_id: string | null;
  gig_id: string;
  demo: boolean;
  title: string;
  seller_name: string;
  buyer_name: string;
  package_name: string;
  price_cents: number;
  fee_cents: number;
  commission_cents: number;
  days: number;
  status: string;
  note: string;
  files: string;
  created_at: string;
};

export async function getOrderRow(orderId: string): Promise<OrderRow | null> {
  const sql = await getSql();
  const rows = await sql<OrderRow>`select *, created_at::text as created_at from orders where id = ${orderId}`;
  return rows[0] ?? null;
}

async function appDisputeOpen(orderId: string): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql<{ status: string }>`select status from disputes where order_id = ${orderId}`;
  return Boolean(rows[0] && (rows[0].status === "Open" || rows[0].status === "In review"));
}

/** Can this order be paid by card with a hold right now? Returns null when yes, else a reason. */
export async function cardBlockedReason(order: OrderRow): Promise<string | null> {
  if (!stripeConfigured()) return "Card payments are not configured on this site.";
  const { ops } = await loadSite();
  if (!ops.payments.card) return "Card payments are turned off on this site.";
  if (order.demo || !order.seller_id) return "This is a sample listing, so it cannot be paid by card.";
  if (order.status === "Cancelled") return "This order was cancelled.";
  if (order.status === "Completed") return "This order is already completed.";
  const account = await refreshPayoutAccount(order.seller_id);
  if (!payoutReady(account)) {
    return "This freelancer has not finished setting up payouts yet, so card payment with a hold is not available. Message them on the order.";
  }
  return null;
}

/** Create (or reuse) a Stripe Checkout Session for a buyer's order. Amounts come from the order row. */
export async function createCheckout(userId: string, orderId: string): Promise<{ url: string }> {
  const stripe = requireStripe();
  const order = await getOrderRow(orderId);
  if (!order || order.buyer_id !== userId) throw new Error("Unknown order.");
  const blocked = await cardBlockedReason(order);
  if (blocked) throw new Error(blocked);
  const account = (await getPayoutAccount(order.seller_id!))!;
  const amountCents = order.price_cents + order.fee_cents;
  const sellerCents = order.price_cents - order.commission_cents;

  const sql = await getSql();
  let row = await paymentForOrder(orderId);
  if (row && ["paid", "refunded", "review"].includes(row.status)) {
    throw new Error(row.status === "review" ? "A payment on this order is being reviewed." : "This order is already paid.");
  }
  if (row?.stripe_session_id && row.amount_cents === amountCents) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(row.stripe_session_id);
      if (existing.status === "open" && existing.url) return { url: existing.url };
    } catch {
      /* create a fresh one */
    }
  }
  if (!row) {
    await sql`
      insert into payments (id, user_id, order_id, gig_id, package_name, price_cents, fee_cents, amount_cents, currency,
        seller_id, seller_account_id, seller_amount_cents, commission_cents)
      values (${`pay_${randomUUID()}`}, ${userId}, ${orderId}, ${order.gig_id}, ${order.package_name}, ${order.price_cents},
        ${order.fee_cents}, ${amountCents}, ${CURRENCY}, ${order.seller_id}, ${account.stripe_account_id}, ${sellerCents},
        ${order.commission_cents})
      on conflict (user_id, order_id) do nothing
    `;
    row = await paymentForOrder(orderId);
    if (!row) throw new Error("Could not start the payment. Try again.");
  }
  const attempt = row.attempts + 1;
  await sql`
    update payments set attempts = ${attempt}, status = 'pending', amount_cents = ${amountCents},
      seller_account_id = ${account.stripe_account_id}, seller_amount_cents = ${sellerCents}, updated_at = now()
    where id = ${row.id} and status in ('pending', 'failed', 'expired')
  `;
  const orderUrl = `${siteOrigin()}/orders/${encodeURIComponent(orderId)}`;
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      quantity: 1,
      price_data: {
        currency: CURRENCY,
        unit_amount: order.price_cents,
        product_data: { name: `${order.title} — ${order.package_name}`.slice(0, 250) },
      },
    },
  ];
  if (order.fee_cents > 0) {
    lineItems.push({
      quantity: 1,
      price_data: { currency: CURRENCY, unit_amount: order.fee_cents, product_data: { name: "Buyer fee" } },
    });
  }
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      line_items: lineItems,
      client_reference_id: row.id,
      metadata: { payment_id: row.id, order_id: orderId },
      // Separate charges and transfers: the charge stays on the platform (held);
      // the freelancer's Transfer is created when the buyer approves the delivery.
      payment_intent_data: { transfer_group: orderId, metadata: { payment_id: row.id, order_id: orderId } },
      success_url: `${orderUrl}?checkout=success`,
      cancel_url: `${orderUrl}?checkout=cancelled`,
    },
    { idempotencyKey: `gigtodo-checkout-${row.id}-${attempt}` },
  );
  await sql`update payments set stripe_session_id = ${session.id}, updated_at = now() where id = ${row.id}`;
  if (!session.url) throw new Error("Stripe did not return a checkout page.");
  return { url: session.url };
}

async function chargeIdForIntent(pi: string | null): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe || !pi) return null;
  try {
    const intent = await stripe.paymentIntents.retrieve(pi);
    const c = intent.latest_charge;
    return typeof c === "string" ? c : (c?.id ?? null);
  } catch {
    return null;
  }
}

/** Apply a Checkout Session result. Never downgrades a paid row. */
export async function applyTransition(t: Transition): Promise<PaymentStatus | null> {
  const sql = await getSql();
  const rows = await sql<{ id: string; order_id: string; amount_cents: number; currency: string; status: PaymentStatus; stripe_session_id: string | null }>`
    select id, order_id, amount_cents, currency, status, stripe_session_id from payments
    where stripe_session_id = ${t.sessionId} or id = ${t.paymentId ?? ""}
    order by (stripe_session_id is not distinct from ${t.sessionId}::text) desc
    limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  if (row.status === "paid" || row.status === "refunded") return row.status;
  if (t.status !== "paid" && row.stripe_session_id !== t.sessionId) return row.status;
  const status = resolveStatus(t, { amountCents: row.amount_cents, currency: row.currency });
  if (status === "expired" && row.status !== "pending") return row.status;
  if (status !== "paid") {
    await sql`update payments set status = ${status}::text, updated_at = now() where id = ${row.id} and status not in ('paid','refunded')`;
    return status;
  }
  const payout = payoutStateOnPaid({ appDisputeOpen: await appDisputeOpen(row.order_id), stripeDisputeOpen: false });
  const charge = await chargeIdForIntent(t.paymentIntent);
  const updated = await sql<{ id: string }>`
    update payments set status = 'paid', payout_state = ${payout}::text, paid_at = now(),
      stripe_payment_intent = coalesce(${t.paymentIntent}, stripe_payment_intent),
      charge_id = coalesce(${charge}, charge_id), updated_at = now()
    where id = ${row.id} and status not in ('paid','refunded')
    returning id
  `;
  if (updated.length) {
    const order = await getOrderRow(row.order_id);
    if (order) {
      const amount = `$${((order.price_cents + order.fee_cents) / 100).toFixed(2)}`;
      await notify({
        userId: order.buyer_id,
        kind: "order",
        emailKind: "payment_held",
        title: "Payment received and held",
        body: `We received ${amount} for "${order.title}". The money is held until you approve the delivery; then the freelancer is paid.`,
        href: `/orders/${order.id}`,
      });
      await notify({
        userId: order.seller_id,
        kind: "order",
        emailKind: "payment_held",
        title: "Order paid — funds held",
        body: `${order.buyer_name} paid for "${order.title}". The money is held by the site and paid out to you when the buyer approves the delivery.`,
        href: `/orders/${order.id}`,
      });
    }
    if (order?.status === "Cancelled") {
      // Paid on a checkout page that was still open when the order was cancelled: give it back.
      await refundCardPayment(row.order_id).catch((err) => {
        console.error("[stripe] refund of a payment on a cancelled order failed:", stripeMessage(err));
      });
      return "paid";
    }
    // If the buyer already approved before paying, release now.
    await releasePayout(row.order_id).catch(() => undefined);
  }
  return "paid";
}

/** Ask Stripe about a pending session (buyer returned before the webhook). */
export async function syncPendingPayment(row: PaymentRow): Promise<void> {
  const stripe = getStripe();
  if (!stripe || row.status !== "pending" || !row.stripe_session_id) return;
  try {
    const session = await stripe.checkout.sessions.retrieve(row.stripe_session_id);
    const t = transitionFromSession(session);
    if (t) await applyTransition(t);
  } catch {
    /* keep pending */
  }
}

/**
 * Pay the freelancer if everything allows it: card-paid, order Completed, no
 * open dispute (app or bank), nothing refunded, and their account can receive
 * transfers. Creates one Stripe Transfer (idempotent per payment).
 */
export async function releasePayout(orderId: string): Promise<PayoutState | null> {
  const p = await paymentForOrder(orderId);
  const order = await getOrderRow(orderId);
  if (!p || !order) return null;
  const sql = await getSql();
  const account = order.seller_id ? await refreshPayoutAccount(order.seller_id) : null;
  const decision = decideRelease({
    paymentStatus: p.status,
    payoutState: p.payout_state,
    orderStatus: order.status,
    appDisputeOpen: await appDisputeOpen(orderId),
    stripeDisputeStatus: p.stripe_dispute_status,
    refundedCents: p.refunded_cents,
    sellerReady: payoutReady(account),
  });
  if (decision.action === "none") return p.payout_state;
  if (decision.action === "block") {
    await sql`update payments set payout_state = 'blocked', last_error = ${`Payout blocked: ${decision.reason}`}, updated_at = now() where id = ${p.id} and payout_state in ('held','awaiting_seller')`;
    return "blocked";
  }
  if (decision.action === "wait_seller") {
    const moved = await sql<{ id: string }>`update payments set payout_state = 'awaiting_seller', updated_at = now() where id = ${p.id} and payout_state in ('held','blocked') returning id`;
    if (moved.length) {
      await notify({
        userId: order.seller_id,
        kind: "order",
        emailKind: "payout_waiting",
        title: "Finish payout setup to get paid",
        body: `"${order.title}" was approved. Finish your payout setup on your account page and the money is sent to you.`,
        href: "/account",
      });
    }
    return "awaiting_seller";
  }
  // Claim the payout so two requests can never transfer twice.
  const claimed = await sql<{ id: string }>`
    update payments set payout_state = 'releasing', updated_at = now()
    where id = ${p.id} and payout_state in ('held','blocked','awaiting_seller') returning id
  `;
  if (!claimed.length) return null;
  const stripe = requireStripe();
  try {
    const transfer = await stripe.transfers.create(
      {
        amount: p.seller_amount_cents ?? p.price_cents - p.commission_cents,
        currency: p.currency,
        destination: account!.stripe_account_id,
        transfer_group: orderId,
        ...(p.charge_id ? { source_transaction: p.charge_id } : {}),
        metadata: { order_id: orderId, payment_id: p.id },
      },
      { idempotencyKey: `gigtodo-transfer-${p.id}` },
    );
    await sql`update payments set payout_state = 'released', transfer_id = ${transfer.id}, last_error = null, updated_at = now() where id = ${p.id}`;
    const amount = `$${((p.seller_amount_cents ?? 0) / 100).toFixed(2)}`;
    await notify({
      userId: order.seller_id,
      kind: "order",
      emailKind: "payout",
      title: "Payout sent",
      body: `${amount} for "${order.title}" was sent to your payout account. Stripe pays it out to your bank on your payout schedule.`,
      href: `/orders/${orderId}`,
    });
    return "released";
  } catch (err) {
    await sql`update payments set payout_state = 'held', last_error = ${`Transfer failed: ${stripeMessage(err)}`}, updated_at = now() where id = ${p.id}`;
    console.error("[stripe] transfer failed:", stripeMessage(err));
    return "held";
  }
}

async function releaseWaitingForSeller(sellerId: string): Promise<void> {
  const sql = await getSql();
  const rows = await sql<{ order_id: string }>`select order_id from payments where seller_id = ${sellerId} and payout_state = 'awaiting_seller'`;
  for (const r of rows) await releasePayout(r.order_id).catch(() => undefined);
}

/** Put a held payout on hold because of an app dispute. */
export async function blockPayout(orderId: string, reason: string): Promise<void> {
  const sql = await getSql();
  await sql`update payments set payout_state = 'blocked', last_error = ${reason}, updated_at = now() where order_id = ${orderId} and payout_state in ('held','awaiting_seller')`;
}

/** After a dispute is closed without a refund: unblock and pay out if the order is complete. */
export async function unblockPayout(orderId: string): Promise<void> {
  const p = await paymentForOrder(orderId);
  if (!p || p.payout_state !== "blocked" || stripeDisputeOpen(p.stripe_dispute_status) || p.refunded_cents > 0) return;
  const sql = await getSql();
  await sql`update payments set payout_state = 'held', last_error = null, updated_at = now() where id = ${p.id} and payout_state = 'blocked'`;
  await releasePayout(orderId);
}

/**
 * Refund a card-paid order in full. If the freelancer was already paid, their
 * Transfer is reversed first; if Stripe refuses either step, nothing is marked
 * refunded and the error is returned to the caller.
 */
export async function refundCardPayment(orderId: string): Promise<"refunded" | "no_card_payment"> {
  const p = await paymentForOrder(orderId);
  if (!p || p.status !== "paid") {
    if (p?.status === "refunded") return "refunded";
    if (p?.status === "pending" && p.stripe_session_id) {
      // Close the open checkout page so the buyer cannot pay a cancelled order.
      const stripe = getStripe();
      await stripe?.checkout.sessions.expire(p.stripe_session_id).catch(() => undefined);
    }
    return "no_card_payment";
  }
  const plan = planRefund({
    paymentStatus: p.status,
    payoutState: p.payout_state,
    amountCents: p.amount_cents,
    refundedCents: p.refunded_cents,
    transferId: p.transfer_id,
  });
  if (!plan.ok) throw new Error(`Cannot refund: ${plan.reason}.`);
  const stripe = requireStripe();
  const sql = await getSql();
  let reversed = false;
  if (plan.reverseTransfer) {
    try {
      const rev = await stripe.transfers.createReversal(
        p.transfer_id!,
        { amount: p.seller_amount_cents ?? undefined, metadata: { order_id: orderId } },
        { idempotencyKey: `gigtodo-reversal-${p.id}` },
      );
      reversed = true;
      await sql`update payments set payout_state = 'reversed', transfer_reversal_id = ${rev.id}, updated_at = now() where id = ${p.id}`;
    } catch (err) {
      const msg = `Stripe would not reverse the freelancer's transfer: ${stripeMessage(err)}`;
      await sql`update payments set last_error = ${msg}, updated_at = now() where id = ${p.id}`;
      throw new Error(msg);
    }
  }
  if (!p.stripe_payment_intent) throw new Error("The payment has no Stripe PaymentIntent to refund.");
  try {
    const refund = await stripe.refunds.create(
      { payment_intent: p.stripe_payment_intent, amount: plan.refundCents, reason: "requested_by_customer", metadata: { order_id: orderId } },
      { idempotencyKey: `gigtodo-refund-${p.id}` },
    );
    if (refund.status === "failed" || refund.status === "canceled") {
      throw new Error(`refund ${refund.status}`);
    }
    await sql`
      update payments set status = 'refunded', refund_id = ${refund.id}, refunded_cents = ${p.amount_cents},
        payout_state = ${reversed ? "reversed" : "refunded"}::text, last_error = null, updated_at = now()
      where id = ${p.id}
    `;
    return "refunded";
  } catch (err) {
    const msg = `Stripe refused the refund: ${stripeMessage(err)}`;
    await sql`update payments set last_error = ${msg}, updated_at = now() where id = ${p.id}`;
    throw new Error(msg);
  }
}

// ── Webhook event handling ──────────────────────────────────────────────────

type ChargeLike = { id: string; payment_intent?: string | { id: string } | null; amount: number; amount_refunded: number };
type DisputeLike = { id: string; charge?: string | { id: string } | null; payment_intent?: string | { id: string } | null; status: string };

const idOf = (v: string | { id: string } | null | undefined) => (v ? (typeof v === "string" ? v : v.id) : null);

async function paymentForCharge(chargeId: string | null, pi: string | null): Promise<PaymentRow | null> {
  if (chargeId) {
    const byCharge = await paymentWhere("charge_id = $1", [chargeId]);
    if (byCharge) return byCharge;
  }
  if (pi) return paymentWhere("stripe_payment_intent = $1", [pi]);
  return null;
}

/** Handle one verified snapshot event. Returns a short status for the response. */
export async function handleStripeEvent(event: Stripe.Event | { id: string; type: string; account?: string; data: { object: unknown } }): Promise<string | null> {
  const sql = await getSql();
  const t = transitionFromEvent(event);
  if (t) return applyTransition(t);

  if (event.type === "charge.refunded") {
    const charge = event.data.object as ChargeLike;
    const p = await paymentForCharge(charge.id, idOf(charge.payment_intent));
    if (!p) return null;
    const full = charge.amount_refunded >= charge.amount;
    const payout = payoutStateAfterRefund(p.payout_state, full);
    await sql`
      update payments set refunded_cents = greatest(refunded_cents, ${charge.amount_refunded}),
        status = case when ${full} then 'refunded' else status end,
        payout_state = ${payout}::text, charge_id = coalesce(charge_id, ${charge.id}), updated_at = now()
      where id = ${p.id}
    `;
    if (full) {
      const changed = await sql<{ id: string }>`update orders set status = 'Cancelled', updated_at = now() where id = ${p.order_id} and status <> 'Cancelled' returning id`;
      const order = await getOrderRow(p.order_id);
      if (changed.length && order) {
        for (const userId of [order.buyer_id, order.seller_id]) {
          await notify({ userId, kind: "order", emailKind: "refund", title: "Order refunded", body: `The card payment for "${order.title}" was refunded and the order is cancelled.`, href: `/orders/${order.id}` });
        }
      }
    }
    if (p.payout_state === "released" && full) {
      await sql`update payments set last_error = 'Refunded in Stripe after the freelancer was paid; reverse the transfer in the Stripe Dashboard if needed.' where id = ${p.id}`;
    }
    return full ? "refunded" : "partially_refunded";
  }

  if (event.type.startsWith("charge.dispute.")) {
    const d = event.data.object as DisputeLike;
    const p = await paymentForCharge(idOf(d.charge), idOf(d.payment_intent));
    if (!p) return null;
    const payout = payoutStateAfterDispute(p.payout_state, d.status);
    await sql`
      update payments set stripe_dispute_id = ${d.id}, stripe_dispute_status = ${d.status},
        payout_state = ${payout}::text, updated_at = now()
      where id = ${p.id}
    `;
    const order = await getOrderRow(p.order_id);
    if (order && (event.type === "charge.dispute.created" || event.type === "charge.dispute.closed")) {
      const { operatorId } = await loadSite();
      const title = event.type === "charge.dispute.created" ? "Card dispute opened" : `Card dispute closed (${d.status})`;
      const body =
        event.type === "charge.dispute.created"
          ? `The buyer's bank opened a dispute on the payment for "${order.title}". The payout is on hold until it is settled.`
          : `The bank dispute on "${order.title}" closed with the result: ${d.status}.`;
      for (const userId of new Set([order.buyer_id, order.seller_id, operatorId])) {
        await notify({ userId, kind: "dispute", emailKind: "stripe_dispute", title, body, href: `/orders/${order.id}` });
      }
    }
    if (d.status === "won" || d.status === "warning_closed") await releasePayout(p.order_id).catch(() => undefined);
    return `dispute_${d.status}`;
  }

  if (event.type === "account.updated") {
    const accountId = (event as { account?: string }).account ?? (event.data.object as { id?: string }).id;
    if (accountId) await refreshPayoutAccountById(accountId).catch(() => undefined);
    return "account_refreshed";
  }

  if (event.type === "transfer.reversed") {
    const tr = event.data.object as { id: string };
    await sql`update payments set payout_state = 'reversed', updated_at = now() where transfer_id = ${tr.id} and payout_state = 'released'`;
    return "transfer_reversed";
  }
  return null;
}
