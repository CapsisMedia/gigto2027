import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CATEGORIES, CONTESTS, money, type Experience } from "@/data/catalog";
import { subcategoryFor } from "@/lib/ops";
import { useMarket } from "@/lib/market-store";
import { useAllJobs } from "@/lib/market/use-listings";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { JobCard } from "@/components/cards";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/jobs/")({
  head: () => ({ meta: [{ title: "Jobs — Gig To Do" }] }),
  component: JobsPage,
});

function JobsPage() {
  const allJobs = useAllJobs();
  const q = useMarket((s) => s.browse.q);
  const cat = useMarket((s) => s.browse.cat);
  const sub = useMarket((s) => s.browse.sub);
  const ops = useMarket((s) => s.ops);
  const setBrowse = useMarket((s) => s.setBrowse);
  const [tab, setTab] = useState<"jobs" | "contests">("jobs");
  const [kind, setKind] = useState<"All" | "Fixed" | "Hourly">("All");
  const [experience, setExperience] = useState<Experience | "Any">("Any");
  const [verified, setVerified] = useState(false);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    const hidden = new Set(ops.hiddenListings);
    const hiddenCats = new Set(ops.categories.filter((row) => row.hidden).map((row) => row.name));
    return allJobs.filter((job) => {
      if (hidden.has(job.id) || hiddenCats.has(job.category)) return false;
      if (cat !== "All" && job.category !== cat) return false;
      if (sub && subcategoryFor(job.category, job.id, job.skills, ops.categories) !== sub) return false;
      if (kind !== "All" && job.kind !== kind) return false;
      if (experience !== "Any" && job.experience !== experience) return false;
      if (verified && !job.paymentVerified) return false;
      if (!query) return true;
      const hay = `${job.title} ${job.description} ${job.skills.join(" ")} ${job.client} ${job.category}`.toLowerCase();
      return query.split(/\s+/).every((word) => hay.includes(word));
    });
  }, [allJobs, q, kind, experience, verified, cat, sub, ops]);

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Open work"
        title="Briefs and prize contests"
        lede="Send a proposal with a number and a letter, or enter a contest when the client wants options before they pick a person."
      />
      <div className="mt-6 flex gap-2" role="tablist" aria-label="Board">
        {(
          [
            ["jobs", "Jobs"],
            ["contests", "Contests"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "h-11 rounded-full px-4 text-sm font-medium",
              tab === id ? "bg-ink text-paper" : "border border-line bg-surface",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "jobs" ? (
        <>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {["All", ...ops.categories.filter((row) => !row.hidden).map((row) => row.name)].map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setBrowse({ cat: name, sub: "" })}
                className={cn("h-10 shrink-0 rounded-full px-3 text-sm font-medium", cat === name ? "bg-ink text-paper" : "border border-line bg-surface")}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 md:flex-row">
            <input
              value={q}
              onChange={(event) => setBrowse({ q: event.target.value })}
              placeholder="Search briefs"
              aria-label="Search jobs"
              className={cn(fieldClass, "flex-1")}
            />
            <select className={fieldClass} value={kind} onChange={(event) => setKind(event.target.value as typeof kind)} aria-label="Budget type">
              <option>All</option>
              <option>Fixed</option>
              <option>Hourly</option>
            </select>
            <select className={fieldClass} value={experience} onChange={(event) => setExperience(event.target.value as typeof experience)} aria-label="Experience">
              <option>Any</option>
              <option>Entry</option>
              <option>Intermediate</option>
              <option>Expert</option>
            </select>
            <button type="button" aria-pressed={verified} onClick={() => setVerified((v) => !v)} className={cn("h-11 rounded-xl px-3 text-sm font-medium", verified ? "bg-pine text-surface" : "border border-line bg-surface")}>
              Payment verified
            </button>
          </div>
          <p className="mt-5 text-sm text-muted tabular-nums">{list.length} briefs</p>
          <div className="mt-4 flex flex-col gap-3">
            {list.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {CONTESTS.map((contest) => (
            <Link
              key={contest.id}
              to="/contests/$contestId"
              params={{ contestId: contest.id }}
              className="flex flex-col rounded-2xl border border-line bg-surface p-5 hover:border-ink"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-pine">{contest.category}</p>
              <h2 className="mt-2 font-display text-2xl">{contest.title}</h2>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted">{contest.brief}</p>
              <p className="mt-4 font-display text-3xl tabular-nums">{money(contest.prize)}</p>
              <p className="text-sm text-muted tabular-nums">
                {contest.entries} entries · {contest.daysLeft} days left
              </p>
            </Link>
          ))}
          <p className="text-sm text-muted md:col-span-3">
            Categories on the job board also include {CATEGORIES.slice(0, 3).join(", ").toLowerCase()}, and the rest.
          </p>
        </div>
      )}
    </Container>
  );
}
