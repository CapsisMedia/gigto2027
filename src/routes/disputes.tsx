import { createFileRoute, Link } from "@tanstack/react-router";
import { useMarket } from "@/lib/market-store";
import { Container, PageIntro } from "@/components/bits";

export const Route = createFileRoute("/disputes")({
  head: () => ({ meta: [{ title: "Disputes — Gig To Do" }] }),
  component: DisputesPage,
});

function DisputesPage() {
  const disputes = useMarket((s) => s.disputes);
  const setDispute = useMarket((s) => s.setDispute);
  const operator = useMarket((s) => s.ops.operator);

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="When it misses"
        title="Disputes"
        lede="A dispute stays attached to one order. The buyer or the freelancer opens it, and while it is open the freelancer is not paid. The site operator moves it to review, resolves it (the payout can then go ahead), or refunds the buyer through Stripe."
      />
      <ul className="mt-8 flex flex-col gap-3">
        {disputes.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-line bg-surface px-5 py-10 text-center text-sm text-muted">
            No open disputes. From an order, say what was promised and what arrived.
          </li>
        ) : (
          disputes.map((dispute) => (
            <li key={dispute.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  {dispute.mine ? (
                    <Link to="/orders/$orderId" params={{ orderId: dispute.orderId }} className="font-medium hover:text-pine">
                      {dispute.orderTitle}
                    </Link>
                  ) : (
                    <span className="font-medium">{dispute.orderTitle}</span>
                  )}
                  <p className="text-sm text-muted">{dispute.reason}</p>
                </div>
                <span className="rounded-full bg-foam px-3 py-1 text-sm font-medium text-pine">{dispute.status}</span>
              </div>
              <p className="mt-3 text-sm">{dispute.detail}</p>
              {dispute.resolution ? <p className="mt-2 text-sm">Resolution: {dispute.resolution}</p> : null}
              {operator && (dispute.status === "Open" || dispute.status === "In review") ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="h-11 rounded-full border border-line px-4 text-sm" onClick={() => setDispute(dispute.id, { status: "In review" })}>
                    In review
                  </button>
                  <button
                    type="button"
                    className="h-11 rounded-full border border-line px-4 text-sm"
                    onClick={() => setDispute(dispute.id, { status: "Resolved", resolution: "Settled without a refund. The payout hold is lifted." })}
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    className="h-11 rounded-full border border-line px-4 text-sm"
                    onClick={() => {
                      if (!window.confirm("Refund the buyer's card payment through Stripe and cancel the order? If the freelancer was already paid, that transfer is reversed first.")) return;
                      setDispute(dispute.id, { status: "Refunded", resolution: "Refunded to the buyer through Stripe." });
                    }}
                  >
                    Refund
                  </button>
                </div>
              ) : dispute.status === "Open" || dispute.status === "In review" ? (
                <p className="mt-3 text-sm text-muted">The site operator settles this. Any payout stays on hold meanwhile.</p>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </Container>
  );
}
