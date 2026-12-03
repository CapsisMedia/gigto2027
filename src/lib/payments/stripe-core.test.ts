import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  accountReadiness,
  decideRelease,
  ORDER_ID_RE,
  payoutStateAfterDispute,
  payoutStateAfterRefund,
  payoutStateOnPaid,
  planRefund,
  priceOrder,
  resolveStatus,
  stripeDisputeOpen,
  transitionFromEvent,
  type ReleaseInput,
} from "./stripe-core.ts";
import { feeFor } from "../ops.ts";

describe("priceOrder (server-side amounts)", () => {
  it("adds the buyer fee for the buyer and keeps the commission from the freelancer", () => {
    const a = priceOrder(280, 5, 10);
    assert.ok(a);
    assert.equal(a.priceCents, 28000);
    assert.equal(a.feeCents, feeFor(280, 5) * 100);
    assert.equal(a.commissionCents, feeFor(280, 10) * 100);
    assert.equal(a.amountCents, a.priceCents + a.feeCents);
    assert.equal(a.sellerCents, a.priceCents - a.commissionCents);
    // platform keeps buyer fee + commission; nothing is created or lost
    assert.equal(a.amountCents, a.sellerCents + a.feeCents + a.commissionCents);
  });
  it("handles zero fees", () => {
    const a = priceOrder(100, 0, 0);
    assert.deepEqual(a, { priceCents: 10000, feeCents: 0, commissionCents: 0, sellerCents: 10000, amountCents: 10000 });
  });
  it("rejects nonsense prices and clamps nonsense percentages", () => {
    assert.equal(priceOrder(0, 5, 10), null);
    assert.equal(priceOrder(Number.NaN, 5, 10), null);
    assert.equal(priceOrder(-5, 5, 10), null);
    const a = priceOrder(100, -50, 500);
    assert.ok(a);
    assert.equal(a.feeCents, 0);
    assert.equal(a.sellerCents, 0); // commission capped at the price, never negative
  });
});

describe("accountReadiness (Connect v2 recipient)", () => {
  const active = { configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { status: "active" } } } } } };
  it("is ready when transfers are active and nothing is due", () => {
    assert.deepEqual(accountReadiness({ ...active, requirements: { entries: [] } }), {
      transfersStatus: "active",
      requirementsDue: 0,
      ready: true,
    });
  });
  it("currently_due or past_due requirements block payout", () => {
    const r = accountReadiness({
      ...active,
      requirements: {
        entries: [
          { awaiting_action_from: "user", minimum_deadline: { status: "currently_due" } },
          { awaiting_action_from: "user", minimum_deadline: { status: "past_due" } },
          { awaiting_action_from: "user", minimum_deadline: { status: "eventually_due" } },
          { awaiting_action_from: "stripe", minimum_deadline: { status: "currently_due" } },
        ],
      },
    });
    assert.equal(r.requirementsDue, 2);
    assert.equal(r.ready, false);
  });
  it("pending capability is not ready", () => {
    assert.equal(accountReadiness({}).ready, false);
    assert.equal(accountReadiness({}).transfersStatus, "pending");
  });
});

describe("checkout events", () => {
  const session = { id: "cs_1", payment_status: "paid", amount_total: 29400, currency: "usd", payment_intent: "pi_1", metadata: { payment_id: "pay_1" } };
  it("maps completed sessions to paid with the payment id", () => {
    const t = transitionFromEvent({ type: "checkout.session.completed", data: { object: session } });
    assert.equal(t?.status, "paid");
    assert.equal(t?.paymentId, "pay_1");
    assert.equal(t?.paymentIntent, "pi_1");
  });
  it("parks amount or currency mismatches for review", () => {
    const t = transitionFromEvent({ type: "checkout.session.completed", data: { object: session } })!;
    assert.equal(resolveStatus(t, { amountCents: 29400, currency: "usd" }), "paid");
    assert.equal(resolveStatus(t, { amountCents: 100, currency: "usd" }), "review");
    assert.equal(resolveStatus(t, { amountCents: 29400, currency: "eur" }), "review");
  });
  it("ignores unrelated events and handles expiry", () => {
    assert.equal(transitionFromEvent({ type: "customer.created", data: { object: {} } }), null);
    assert.equal(transitionFromEvent({ type: "checkout.session.expired", data: { object: { id: "cs_2" } } })?.status, "expired");
  });
  it("money arrives held, or blocked when a dispute is open", () => {
    assert.equal(payoutStateOnPaid({ appDisputeOpen: false, stripeDisputeOpen: false }), "held");
    assert.equal(payoutStateOnPaid({ appDisputeOpen: true, stripeDisputeOpen: false }), "blocked");
  });
});

describe("decideRelease (hold until the buyer approves)", () => {
  const base: ReleaseInput = {
    paymentStatus: "paid",
    payoutState: "held",
    orderStatus: "Completed",
    appDisputeOpen: false,
    stripeDisputeStatus: null,
    refundedCents: 0,
    sellerReady: true,
  };
  it("transfers only after approval with a payout-ready freelancer", () => {
    assert.deepEqual(decideRelease(base), { action: "transfer" });
    assert.equal(decideRelease({ ...base, orderStatus: "Delivered" }).action, "none");
    assert.equal(decideRelease({ ...base, sellerReady: false }).action, "wait_seller");
  });
  it("never pays out unpaid, refunded or already released orders", () => {
    assert.equal(decideRelease({ ...base, paymentStatus: null }).action, "none");
    assert.equal(decideRelease({ ...base, paymentStatus: "refunded" }).action, "none");
    assert.equal(decideRelease({ ...base, payoutState: "released" }).action, "none");
    assert.equal(decideRelease({ ...base, payoutState: "releasing" }).action, "none");
    assert.equal(decideRelease({ ...base, payoutState: "refunded" }).action, "none");
  });
  it("disputes and partial refunds block the payout", () => {
    assert.equal(decideRelease({ ...base, appDisputeOpen: true }).action, "block");
    assert.equal(decideRelease({ ...base, stripeDisputeStatus: "needs_response" }).action, "block");
    assert.equal(decideRelease({ ...base, stripeDisputeStatus: "lost" }).action, "block");
    assert.equal(decideRelease({ ...base, refundedCents: 100 }).action, "block");
    assert.equal(decideRelease({ ...base, stripeDisputeStatus: "won" }).action, "transfer");
  });
  it("a blocked payout can go ahead once the dispute is cleared", () => {
    assert.equal(decideRelease({ ...base, payoutState: "blocked" }).action, "transfer");
    assert.equal(decideRelease({ ...base, payoutState: "awaiting_seller" }).action, "transfer");
  });
  it("knows which Stripe dispute statuses are open", () => {
    assert.equal(stripeDisputeOpen("under_review"), true);
    assert.equal(stripeDisputeOpen("won"), false);
    assert.equal(stripeDisputeOpen(null), false);
  });
});

describe("planRefund", () => {
  const paid = { paymentStatus: "paid" as const, payoutState: "held" as const, amountCents: 29400, refundedCents: 0, transferId: null };
  it("refunds the remaining amount before payout without a reversal", () => {
    assert.deepEqual(planRefund(paid), { ok: true, reverseTransfer: false, refundCents: 29400 });
    assert.deepEqual(planRefund({ ...paid, refundedCents: 400 }), { ok: true, reverseTransfer: false, refundCents: 29000 });
  });
  it("reverses the transfer first when the freelancer was already paid", () => {
    assert.deepEqual(planRefund({ ...paid, payoutState: "released", transferId: "tr_1" }), {
      ok: true,
      reverseTransfer: true,
      refundCents: 29400,
    });
  });
  it("refuses when nothing can be refunded or a payout is mid-flight", () => {
    assert.equal(planRefund({ ...paid, paymentStatus: null }).ok, false);
    assert.equal(planRefund({ ...paid, paymentStatus: "refunded" }).ok, false);
    assert.equal(planRefund({ ...paid, payoutState: "releasing" }).ok, false);
    assert.equal(planRefund({ ...paid, refundedCents: 29400 }).ok, false);
  });
});

describe("payout state after Stripe events", () => {
  it("charge.refunded", () => {
    assert.equal(payoutStateAfterRefund("held", true), "refunded");
    assert.equal(payoutStateAfterRefund("held", false), "blocked");
    assert.equal(payoutStateAfterRefund("released", true), "released"); // reversal is a separate, explicit step
  });
  it("charge.dispute.*", () => {
    assert.equal(payoutStateAfterDispute("held", "needs_response"), "blocked");
    assert.equal(payoutStateAfterDispute("blocked", "won"), "held");
    assert.equal(payoutStateAfterDispute("blocked", "lost"), "refunded");
    assert.equal(payoutStateAfterDispute("released", "needs_response"), "released");
  });
});

describe("ORDER_ID_RE", () => {
  it("accepts server order ids only", () => {
    assert.ok(ORDER_ID_RE.test("ord-2b7c1e7a-3f1d-4c55-9a1e-123456789abc"));
    assert.ok(!ORDER_ID_RE.test("ord-../../etc"));
    assert.ok(!ORDER_ID_RE.test("gig-1"));
  });
});
