import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CreditCard } from "lucide-react";
import { getOrderPayment, startCardCheckout, type OrderPaymentView } from "@/lib/payments/payments.functions";
import { useMarket } from "@/lib/market-store";

function cents(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
}

const PAYOUT_TEXT: Record<string, string> = {
  held: "The payment is held by the platform. The freelancer is paid when the buyer approves the delivery.",
  blocked: "A dispute is open, so the payout is on hold until the site operator settles it.",
  awaiting_seller:
    "The buyer approved the delivery. The payout is sent as soon as the freelancer finishes payout setup with Stripe.",
  releasing: "The buyer approved the delivery. The payout to the freelancer is being sent.",
  released: "The buyer approved the delivery and the freelancer's share was transferred through Stripe.",
  refunded: "The card payment was refunded to the buyer through Stripe.",
  reversed: "The payout was reversed and the card payment refunded to the buyer through Stripe.",
};

/**
 * Card payment panel for an order. Buyers pay through Stripe Checkout; the
 * payment stays on the platform until they approve the delivery, then the
 * freelancer's share is transferred to their connected Stripe account.
 */
export function CardPayment({ orderId, paymentKey }: { orderId: string; paymentKey?: string }) {
  const [view, setView] = useState<OrderPaymentView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refreshMarket = useMarket((s) => s.refreshMarket);
  const [returning] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("checkout"),
  );

  const load = useCallback(async () => {
    try {
      const next = await getOrderPayment({ data: { orderId } });
      setView(next);
      setError("");
      return next;
    } catch {
      setError("Could not load the payment status.");
      return null;
    }
  }, [orderId]);

  useEffect(() => {
    let cancel = false;
    let tries = 0;
    const tick = async () => {
      const next = await load();
      tries += 1;
      // After returning from Stripe, poll briefly until the webhook lands.
      if (!cancel && returning === "success" && next?.status === "pending" && tries < 10) {
        setTimeout(() => void tick(), 2000);
      } else if (!cancel && returning === "success" && next?.status === "paid") {
        void refreshMarket();
      }
    };
    void tick();
    return () => {
      cancel = true;
    };
  }, [load, returning, paymentKey, refreshMarket]);

  async function pay() {
    setBusy(true);
    setError("");
    try {
      const { url } = await startCardCheckout({ data: { orderId } });
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the card payment.");
      setBusy(false);
    }
  }

  if (!view) return error ? <p className="text-sm text-clay">{error}</p> : null;
  const done = view.status === "paid" || view.status === "refunded";

  return (
    <section className="rounded-2xl border border-line bg-surface p-5" data-testid="card-payment">
      <h2 className="flex items-center gap-2 font-display text-2xl">
        <CreditCard className="size-5" /> Card payment
      </h2>
      {done ? (
        <>
          <p className="mt-2 text-sm font-medium text-pine" data-testid="payment-status">
            {view.status === "refunded" ? "Refunded" : "Paid by card"} · {cents(view.amountCents, view.currency)}
          </p>
          <p className="mt-1 text-sm text-muted" data-testid="payout-state" data-state={view.payoutState}>
            {PAYOUT_TEXT[view.payoutState] ?? ""}
          </p>
          {view.role !== "buyer" ? (
            <p className="mt-1 text-sm text-muted tabular-nums">
              Freelancer share {cents(view.sellerCents, view.currency)} of the {cents(view.priceCents, view.currency)} package.
            </p>
          ) : null}
          {view.disputeStatus ? (
            <p className="mt-1 text-sm text-clay">Card dispute with the bank: {view.disputeStatus.replace(/_/g, " ")}.</p>
          ) : null}
          {view.role === "seller" && view.payoutState === "awaiting_seller" ? (
            <Link to="/account" className="mt-2 inline-flex text-sm font-medium text-pine">
              Finish payout setup
            </Link>
          ) : null}
          {view.lastError ? <p className="mt-1 text-xs text-clay">Last payout note: {view.lastError}</p> : null}
        </>
      ) : view.status === "review" ? (
        <p className="mt-2 text-sm text-clay">A card payment on this order is being reviewed by the site.</p>
      ) : view.role !== "buyer" ? (
        <p className="mt-2 text-sm text-muted">
          {view.status === "pending" ? "The buyer has started a card payment." : "The buyer has not paid by card yet."}
          {view.blockedReason ? ` ${view.blockedReason}` : ""}
        </p>
      ) : view.blockedReason ? (
        <p className="mt-2 text-sm text-muted" data-testid="card-blocked">
          {view.blockedReason}
        </p>
      ) : (
        <>
          {returning === "success" && view.status === "pending" ? (
            <p className="mt-2 text-sm text-muted">Confirming your payment with Stripe…</p>
          ) : null}
          {returning === "cancelled" ? (
            <p className="mt-2 text-sm text-muted">Checkout was cancelled. You can try again.</p>
          ) : null}
          {view.status === "failed" ? <p className="mt-2 text-sm text-clay">The last card payment failed.</p> : null}
          <p className="mt-2 text-sm text-muted tabular-nums">
            Package {cents(view.priceCents, view.currency)}
            {view.feeCents ? ` + buyer fee ${cents(view.feeCents, view.currency)}` : ""} · secure checkout by Stripe. The
            payment is held by the platform until you approve the delivery.
          </p>
          <button
            type="button"
            disabled={busy || !view.canPay}
            onClick={() => void pay()}
            className="tap mt-4 inline-flex h-11 items-center rounded-full bg-pine px-5 text-sm font-semibold text-surface disabled:opacity-60"
          >
            {busy ? "Opening checkout…" : `Pay ${cents(view.amountCents, view.currency)} by card`}
          </button>
        </>
      )}
      {error ? <p className="mt-2 text-sm text-clay">{error}</p> : null}
    </section>
  );
}
