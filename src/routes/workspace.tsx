import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { money } from "@/data/catalog";
import { useMarket, type OrderStatus } from "@/lib/market-store";
import { paymentLabel } from "@/lib/payments/labels";
import { Container, EmptyState, PageIntro } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/workspace")({
  head: () => ({ meta: [{ title: "Studio — Gig To Do" }] }),
  component: WorkspacePage,
});

function WorkspacePage() {
  const role = useMarket((s) => s.role);
  const name = useMarket((s) => s.account?.displayName ?? "you");
  const orders = useMarket((s) => s.orders);
  const proposals = useMarket((s) => s.proposals);
  const myGigs = useMarket((s) => s.myGigs);
  const myJobs = useMarket((s) => s.myJobs);
  const entries = useMarket((s) => s.entries);
  const setStatus = useMarket((s) => s.setOrderStatus);
  const [tab, setTab] = useState(role === "hiring" ? "orders" : "deliver");

  useEffect(() => {
    setTab(role === "hiring" ? "orders" : "deliver");
  }, [role]);

  const buying = orders.filter((order) => order.side === "buying");
  const selling = orders.filter((order) => order.side === "selling");

  const tabs =
    role === "hiring"
      ? [
          ["orders", "Orders"],
          ["briefs", "My briefs"],
          ["entries", "Contests"],
        ]
      : [
          ["deliver", "To deliver"],
          ["proposals", "Proposals"],
          ["gigs", "My gigs"],
          ["entries", "Contests"],
        ];

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker={role === "hiring" ? `Hiring as ${name}` : `Freelancing as ${name}`}
        title="Your studio"
        lede="Orders and proposals are shared with the other party; contest entries stay on your account. Buyers and freelancers who registered for both can switch in the header."
      />
      <div className="mt-6 flex gap-2 overflow-x-auto" role="tablist">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "h-11 shrink-0 rounded-full px-4 text-sm font-medium",
              tab === id ? "bg-ink text-paper" : "border border-line bg-surface",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-3">
        {tab === "orders" ? (
          buying.length === 0 ? (
            <EmptyState
              title="No orders yet"
              body="Buy a package when you know the deliverable. You can approve it or send it back from here."
              to="/gigs"
              action="Browse gigs"
            />
          ) : (
            buying.map((order) => (
              <OrderRow
                key={order.id}
                orderId={order.id}
                title={order.title}
                meta={`${order.packageName} · ${order.withName} · due ${order.due} · ${paymentLabel(order)}`}
                price={order.price}
                status={order.status}
                note={order.note}
                actions={
                  order.status === "Delivered"
                    ? [
                        ["Completed", "Approve"],
                        ["Revision", "Request revision"],
                      ]
                    : order.status === "Revision"
                      ? [["Completed", "Approve"]]
                      : []
                }
                onAction={(status) => {
                  setStatus(order.id, status);
                  toast.success(status === "Completed" ? "Order approved. Any held card payment is released to the freelancer." : "Revision requested.");
                }}
              />
            ))
          )
        ) : null}

        {tab === "deliver" ? (
          selling.length === 0 ? (
            <EmptyState
              title="Nothing to deliver"
              body="When a client orders your gig, it shows up here with their note attached."
              to="/new/gig"
              action="Offer a gig"
            />
          ) : (
            selling.map((order) => (
              <OrderRow
                key={order.id}
                orderId={order.id}
                title={order.title}
                meta={`${order.withName} · ${order.packageName} · due ${order.due} · ${paymentLabel(order)}`}
                price={order.price}
                status={order.status}
                note={order.note}
                actions={order.status === "Active" || order.status === "Revision" ? [["Delivered", "Mark delivered"]] : []}
                onAction={(status) => {
                  setStatus(order.id, status);
                  toast.success("Marked delivered. The client can approve it.");
                }}
              />
            ))
          )
        ) : null}

        {tab === "proposals" ? (
          proposals.length === 0 ? (
            <EmptyState
              title="No proposals"
              body="Open a brief and send a bid with a letter. Shortlisted work stays here."
              to="/jobs"
              action="See open jobs"
            />
          ) : (
            proposals.map((proposal) => (
              <article key={proposal.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link to="/jobs/$jobId" params={{ jobId: proposal.jobId }} className="font-medium hover:text-pine">
                      {proposal.jobTitle}
                    </Link>
                    <p className="text-sm text-muted">
                      {proposal.bid} · {proposal.days} days
                    </p>
                  </div>
                  <span className="rounded-full bg-foam px-3 py-1 text-sm font-medium text-pine">{proposal.status}</span>
                </div>
                <p className="mt-3 text-sm">{proposal.letter}</p>
              </article>
            ))
          )
        ) : null}

        {tab === "gigs" ? (
          myGigs.length === 0 ? (
            <EmptyState
              title="You have not offered a gig"
              body="Three tiers, a delivery window, and a description. It shows up in Explore as soon as you publish."
              to="/new/gig"
              action="Offer a gig"
            />
          ) : (
            myGigs.map((gig) => (
              <Link key={gig.id} to="/gigs/$gigId" params={{ gigId: gig.id }} className="rounded-2xl border border-line bg-surface p-4 hover:border-ink">
                <p className="text-xs font-medium text-pine">{gig.category}</p>
                <h2 className="mt-1 font-medium">{gig.title}</h2>
                <p className="mt-1 text-sm text-muted">From {money(Math.min(...gig.packages.map((item) => item.price)))}</p>
              </Link>
            ))
          )
        ) : null}

        {tab === "briefs" ? (
          myJobs.length === 0 ? (
            <EmptyState
              title="No briefs posted"
              body="Describe the work, the budget, and the level. Talent can be invited from their profile."
              to="/new/job"
              action="Post a job"
            />
          ) : (
            myJobs.map((job) => (
              <Link key={job.id} to="/jobs/$jobId" params={{ jobId: job.id }} className="rounded-2xl border border-line bg-surface p-4 hover:border-ink">
                <h2 className="font-medium">{job.title}</h2>
                <p className="mt-1 text-sm text-muted">
                  {job.budgetLabel} · {job.kind} · {job.experience}
                </p>
              </Link>
            ))
          )
        ) : null}

        {tab === "entries" ? (
          entries.length === 0 ? (
            <EmptyState
              title="No contest entries"
              body="Contests pay a prize for a direction — a mark, a name, a storyboard — before you hire anyone."
              to="/jobs"
              action="See contests"
            />
          ) : (
            entries.map((entry) => (
              <article key={entry.id} className="rounded-2xl border border-line bg-surface p-4">
                <Link to="/contests/$contestId" params={{ contestId: entry.contestId }} className="font-medium hover:text-pine">
                  {entry.title}
                </Link>
                <p className="mt-2 text-sm">{entry.concept}</p>
              </article>
            ))
          )
        ) : null}
      </div>
    </Container>
  );
}

function OrderRow({
  orderId,
  title,
  meta,
  price,
  status,
  note,
  actions,
  onAction,
}: {
  orderId: string;
  title: string;
  meta: string;
  price: number;
  status: OrderStatus;
  note: string;
  actions: Array<[OrderStatus, string]>;
  onAction: (status: OrderStatus) => void;
}) {
  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/orders/$orderId" params={{ orderId }} className="font-medium hover:text-pine">
            {title}
          </Link>
          <p className="text-sm text-muted">{meta}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl tabular-nums">{money(price)}</p>
          <p className="text-xs font-medium text-pine">{status}</p>
        </div>
      </div>
      <p className="mt-3 text-sm">{note}</p>
      {actions.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {actions.map(([statusId, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => onAction(statusId)}
              className="tap h-11 rounded-full border border-line px-4 text-sm font-medium hover:border-ink"
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </article>
  );
}
