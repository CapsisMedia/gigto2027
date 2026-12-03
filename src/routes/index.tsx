import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, Layers, MessagesSquare } from "lucide-react";
import {
  CATEGORIES,
  CONTESTS,
  SELLERS,
  money,
} from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useAllGigs, useAllJobs } from "@/lib/market/use-listings";
import { CategoryIcon, Container } from "@/components/bits";
import { GigCard, JobCard, TalentCard } from "@/components/cards";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "Gig To Do — Hire the outcome, or the person" }],
  }),
  component: Home,
});

type Mode = "gigs" | "people" | "jobs";

function Home() {
  const navigate = useNavigate();
  const setBrowse = useMarket((s) => s.setBrowse);
  const role = useMarket((s) => s.role);
  const ops = useMarket((s) => s.ops);
  const allGigs = useAllGigs();
  const allJobs = useAllJobs();
  const [mode, setMode] = useState<Mode>("gigs");
  const [q, setQ] = useState("");

  function search(event: FormEvent) {
    event.preventDefault();
    setBrowse({ q, cat: "All", sub: "" });
    const to = mode === "gigs" ? "/gigs" : mode === "people" ? "/talent" : "/jobs";
    void navigate({ to });
  }

  return (
    <div>
      <section className="border-b border-line">
        <Container className="py-12 md:py-16">
          <p className="text-sm font-medium text-pine">Gigs, talent, jobs, and contests</p>
          <h1 className="mt-3 max-w-3xl font-display text-5xl tracking-tight md:text-6xl">
            {ops.homeHeadline}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">{ops.homeLede}</p>

          <form onSubmit={search} className="mt-8 rounded-2xl border border-line bg-surface p-2">
            <div className="flex flex-col gap-2 md:flex-row md:items-center">
              <div className="flex rounded-full bg-sand p-1" role="tablist" aria-label="Search in">
                {(
                  [
                    ["gigs", "Gigs"],
                    ["people", "People"],
                    ["jobs", "Jobs"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={mode === id}
                    onClick={() => setMode(id)}
                    className={cn(
                      "h-10 flex-1 rounded-full px-4 text-sm font-medium md:flex-none",
                      mode === id ? "bg-ink text-paper" : "text-muted",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="sr-only" htmlFor="home-search">
                Search
              </label>
              <input
                id="home-search"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder={
                  mode === "gigs"
                    ? "Try brand, captions, React…"
                    : mode === "people"
                      ? "Try illustrator, writer, API…"
                      : "Try clinic, deck, onboarding…"
                }
                className="h-11 flex-1 bg-transparent px-3 text-base outline-none"
              />
              <button
                type="submit"
                className="tap h-11 rounded-full bg-pine px-5 text-sm font-semibold text-surface"
              >
                Search
              </button>
            </div>
          </form>

          <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            <div>
              <dt className="sr-only">Gigs</dt>
              <dd className="tabular-nums">{allGigs.length} packaged gigs</dd>
            </div>
            <div>
              <dt className="sr-only">Specialists</dt>
              <dd className="tabular-nums">{SELLERS.length} sample profiles</dd>
            </div>
            <div>
              <dt className="sr-only">Jobs</dt>
              <dd className="tabular-nums">{allJobs.length} open briefs</dd>
            </div>
            <div>
              <dt className="sr-only">Contests</dt>
              <dd className="tabular-nums">{CONTESTS.length} contests</dd>
            </div>
          </dl>
        </Container>
      </section>

      <section className="border-b border-line">
        <Container className="flex gap-2 overflow-x-auto py-4">
          {ops.categories
            .filter((row) => !row.hidden)
            .map((row) => (
            <button
              key={row.name}
              type="button"
              onClick={() => {
                setBrowse({ q: "", cat: row.name, sub: "" });
                void navigate({ to: "/gigs" });
              }}
              className="tap inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium"
            >
              <CategoryIcon category={row.name as (typeof CATEGORIES)[number]} className="size-4 text-pine" />
              {row.name}
            </button>
          ))}
        </Container>
      </section>

      <section className="py-12 md:py-14">
        <Container>
          <div className="grid gap-4 md:grid-cols-3">
            <ModeCard
              kicker="Like a gig"
              title="Buy a package"
              body="Three tiers, a delivery date, and revisions written down before anyone starts."
              meta={`From ${money(180)}`}
              action={
                <Link to="/gigs/$gigId" params={{ gigId: "g1" }} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-pine">
                  See Lena’s brand system
                  <ArrowRight className="size-4" />
                </Link>
              }
            />
            <ModeCard
              kicker="Like a brief"
              title="Post the work"
              body="Fixed or hourly. People send a bid and a letter. You shortlist in the studio."
              meta="$45–$70/hr"
              action={
                <Link to="/jobs/$jobId" params={{ jobId: "j2" }} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-pine">
                  Read the clinic API
                  <ArrowRight className="size-4" />
                </Link>
              }
            />
            <ModeCard
              kicker="Like a contest"
              title="Pay for the best option"
              body="A clear brief and a prize. Useful when you want a mark, a name, or a board — not a retainer."
              meta={`${money(700)} prize`}
              action={
                <Link to="/contests/$contestId" params={{ contestId: "c1" }} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-pine">
                  Night bakery stamp
                  <ArrowRight className="size-4" />
                </Link>
              }
            />
          </div>
        </Container>
      </section>

      <section className="pb-4">
        <Container>
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl tracking-tight">Gigs people reorder</h2>
            <Link to="/gigs" className="inline-flex items-center gap-1 text-sm font-medium text-pine">
              All gigs <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {allGigs.slice(0, 4).map((gig) => (
              <GigCard key={gig.id} gig={gig} />
            ))}
          </div>
        </Container>
      </section>

      <section className="py-12">
        <Container className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="mb-5 flex items-end justify-between">
              <h2 className="font-display text-3xl tracking-tight">Open briefs</h2>
              <Link to="/jobs" className="text-sm font-medium text-pine">
                Job board
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {allJobs.slice(0, 3).map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          </div>
          <div>
            <div className="mb-5 flex items-end justify-between">
              <h2 className="font-display text-3xl tracking-tight">Available now</h2>
              <Link to="/talent" className="text-sm font-medium text-pine">
                All talent
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {SELLERS.filter((seller) => seller.available)
                .slice(0, 3)
                .map((seller) => (
                  <TalentCard key={seller.id} seller={seller} />
                ))}
            </div>
          </div>
        </Container>
      </section>

      <section id="how" className="border-t border-line py-12 md:py-16">
        <Container>
          <h2 className="font-display text-3xl tracking-tight md:text-4xl">
            {role === "hiring" ? "How hiring works" : "How freelancing works"}
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {(role === "hiring" ? HIRE_STEPS : WORK_STEPS).map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                <p className="font-display text-3xl text-pine">{index + 1}</p>
                <h3 className="mt-3 text-lg font-medium">{step.title}</h3>
                <p className="mt-2 text-sm text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            <Trust icon={<ShieldCheck className="size-5" />} title="Held until you approve" body="Card payments stay with the platform until you accept the delivery, then the freelancer is paid. Request a revision, open a dispute, or get a refund through Stripe before that." />
            <Trust icon={<Layers className="size-5" />} title="Scope before the handshake" body="Packages list days, revisions, and what is included. Briefs list budget, level, and whether milestones apply." />
            <Trust icon={<MessagesSquare className="size-5" />} title="One thread per piece of work" body="Each order has its own message thread between buyer and freelancer, next to the files and the status." />
          </ul>
        </Container>
      </section>
    </div>
  );
}

const HIRE_STEPS = [
  {
    title: "Pick the shape of the work",
    body: "A gig if the deliverable is known. A job if you need proposals. A contest if you want several directions for a prize.",
  },
  {
    title: "Write the constraint",
    body: "Requirements on a gig, a bid range on a job, a must-include list on a contest. Vague briefs get vague work.",
  },
  {
    title: "Approve in the studio",
    body: "Deliveries sit in your workspace until you accept them or send them back. Nothing completes itself.",
  },
];

const WORK_STEPS = [
  {
    title: "Offer a package or a bid",
    body: "Publish a gig with three tiers, or send a proposal with a number, a timeline, and a letter.",
  },
  {
    title: "Deliver against the note",
    body: "Client orders show the original requirement. Mark them delivered when the work matches that note.",
  },
  {
    title: "Keep the thread",
    body: "Questions stay in the inbox next to the order, not in a separate tool you will forget to check.",
  },
];

function ModeCard({
  kicker,
  title,
  body,
  action,
  meta,
}: {
  kicker: string;
  title: string;
  body: string;
  action: ReactNode;
  meta: string;
}) {
  return (
    <article className="flex flex-col rounded-2xl border border-line bg-surface p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-pine">{kicker}</p>
      <h2 className="mt-2 font-display text-2xl">{title}</h2>
      <p className="mt-2 flex-1 text-sm text-muted">{body}</p>
      <p className="mt-4 font-medium tabular-nums">{meta}</p>
      {action}
    </article>
  );
}

function Trust({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 text-pine">{icon}</span>
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="mt-1 text-sm text-muted">{body}</p>
      </div>
    </li>
  );
}
