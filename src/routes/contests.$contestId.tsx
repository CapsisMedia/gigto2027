import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CONTESTS, money } from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/contests/$contestId")({
  head: () => ({ meta: [{ title: "Contest — Gig To Do" }] }),
  component: ContestPage,
});

function ContestPage() {
  const { contestId } = Route.useParams();
  const navigate = useNavigate();
  const contest = CONTESTS.find((item) => item.id === contestId);
  const entries = useMarket((s) => s.entries);
  const addEntry = useMarket((s) => s.addEntry);
  const contestsOpen = useMarket((s) => s.ops.permissions.contests);
  const gate = useGateAction();
  const mine = entries.find((entry) => entry.contestId === contestId);
  const [concept, setConcept] = useState(mine?.concept ?? "");
  const [error, setError] = useState("");

  if (!contest) {
    return (
      <Container className="py-16">
        <h1 className="font-display text-4xl">Contest closed</h1>
        <Link to="/jobs" className="mt-4 inline-block text-sm font-medium text-pine">
          Back to the board
        </Link>
      </Container>
    );
  }

  return (
    <Container className="py-8 md:py-10">
      <p className="text-sm font-medium text-pine">{contest.category} contest</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl tracking-tight md:text-5xl">{contest.title}</h1>
      <p className="mt-3 text-sm text-muted tabular-nums">
        {contest.entries} entries · {contest.daysLeft} days left
      </p>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <p className="max-w-2xl text-base">{contest.brief}</p>
          <h2 className="mt-8 text-sm font-medium uppercase tracking-wider text-muted">Must include</h2>
          <ul className="mt-3 space-y-2">
            {contest.must.map((item) => (
              <li key={item} className="rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                {item}
              </li>
            ))}
          </ul>
        </div>
        <form
          className="rounded-2xl border border-line bg-surface p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!gate("freelancer")) return;
            if (!contestsOpen) {
              setError("Contests are closed on this marketplace.");
              return;
            }
            if (concept.trim().length < 24) {
              setError("Describe the idea in a few sentences. A title alone will not win this.");
              return;
            }
            addEntry({
              id: mine?.id ?? `ent-${crypto.randomUUID()}`,
              contestId: contest.id,
              title: contest.title,
              concept: concept.trim(),
            });
            toast.success(mine ? "Entry updated." : "Entry submitted. The prize is still open.");
            void navigate({ to: "/workspace" });
          }}
        >
          <p className="text-sm text-muted">Prize</p>
          <p className="font-display text-4xl tabular-nums">{money(contest.prize)}</p>
          <label className="mt-4 block text-sm font-medium">
            Your concept
            <textarea
              value={concept}
              onChange={(event) => setConcept(event.target.value)}
              rows={7}
              className={cn(fieldClass, "mt-1.5 h-auto w-full py-3")}
              placeholder="What you would make, and the one choice you would not compromise."
            />
          </label>
          {error ? <p className="mt-2 text-sm text-clay">{error}</p> : null}
          <button type="submit" className="tap mt-4 h-12 w-full rounded-full bg-pine text-sm font-semibold text-surface">
            {mine ? "Update entry" : "Enter contest"}
          </button>
          <p className="mt-3 text-xs text-muted">One entry per contest. Updating replaces the last one.</p>
        </form>
      </div>
    </Container>
  );
}
