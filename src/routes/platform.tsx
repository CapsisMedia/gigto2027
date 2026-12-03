import { createFileRoute, Link } from "@tanstack/react-router";
import { snapshotStudio, useMarket } from "@/lib/market-store";
import { Container, PageIntro } from "@/components/bits";

export const Route = createFileRoute("/platform")({
  head: () => ({ meta: [{ title: "This install — Gig To Do" }] }),
  component: PlatformPage,
});

const POINTS: { title: string; body: string }[] = [
  {
    title: "Self-hosted installation",
    body: "This marketplace is the software you run. Accounts, orders, and the desk live in your database, not in a rented storefront you cannot leave.",
  },
  {
    title: "Control over hosting",
    body: "You choose where it runs. Moving the install means moving the database and this application. Nothing here phones a required host to unlock a page.",
  },
  {
    title: "Control over marketplace data",
    body: "Export what the signed-in account can see — its orders, gigs, briefs, proposals, disputes, notices, and personal studio — as a file you keep. The operator can also back up the whole Postgres database.",
  },
  {
    title: "Customizable branding",
    body: "Name, tagline, homepage lines, announcement, and accent are settings. Change them on the desk. They apply to this install immediately.",
  },
  {
    title: "Flexible configuration",
    body: "Fees, payment methods, dispute window, listing approval, and who may post are switches. They are not a plan you upgrade into.",
  },
  {
    title: "Extensible source",
    body: "Categories, permissions, and checkout rules are configuration on top of this codebase. A change to how the marketplace behaves starts in the source you already have.",
  },
  {
    title: "No mandatory subscription",
    body: "There is no seat fee and no required plan. The only money settings are the commission and buyer fee you set. Turn both to zero if you want.",
  },
  {
    title: "Compatible integrations",
    body: "Card payments run on Stripe (Checkout, with Connect payouts to freelancers) using your own keys. Email notices go out through any SMTP server you configure. Both are optional; the site runs without them.",
  },
];

function PlatformPage() {
  const ops = useMarket((s) => s.ops);

  function download() {
    const state = useMarket.getState();
    const data = {
      studio: snapshotStudio(state),
      orders: state.orders,
      gigs: state.myGigs,
      briefs: state.myJobs,
      proposals: state.proposals,
      proposalsReceived: state.received,
      disputes: state.disputes,
      notices: state.serverNotices,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "gig-to-do-studio.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker={ops.brandName}
        title="Your install, not a rented one"
        lede={ops.tagline}
      />
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={download} className="tap h-11 rounded-full bg-pine px-4 text-sm font-semibold text-surface">
          Export my data
        </button>
        <Link to="/admin" className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium">
          Open the desk
        </Link>
      </div>
      <dl className="mt-8 grid gap-3 md:grid-cols-2">
        {POINTS.map((point) => (
          <div key={point.title} className="rounded-2xl border border-line bg-surface p-5">
            <dt className="font-medium">{point.title}</dt>
            <dd className="mt-2 text-sm text-muted">{point.body}</dd>
          </div>
        ))}
      </dl>
    </Container>
  );
}
