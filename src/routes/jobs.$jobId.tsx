import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, Clock } from "lucide-react";
import { toast } from "sonner";
import { findJob, isSampleJob, money } from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass, SaveButton } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/jobs/$jobId")({
  head: () => ({ meta: [{ title: "Job — Gig To Do" }] }),
  component: JobPage,
});

function JobPage() {
  const { jobId } = Route.useParams();
  const navigate = useNavigate();
  const myJobs = useMarket((s) => s.myJobs);
  const marketJobs = useMarket((s) => s.marketJobs);
  const job = findJob(jobId, [...myJobs, ...marketJobs]);
  const mine = myJobs.some((item) => item.id === jobId);
  const received = useMarket((s) => s.received.filter((item) => item.jobId === jobId));
  const setProposalStatus = useMarket((s) => s.setProposalStatus);
  const [busy, setBusy] = useState(false);
  const saved = useMarket((s) => s.savedJobs.includes(jobId));
  const toggle = useMarket((s) => s.toggleJob);
  const proposals = useMarket((s) => s.proposals);
  const sendProposal = useMarket((s) => s.sendProposal);
  const setRole = useMarket((s) => s.setRole);
  const gate = useGateAction();
  const existing = proposals.find((item) => item.jobId === jobId);
  const [bid, setBid] = useState(job?.kind === "Hourly" ? "60" : job ? String(job.budgetSort) : "");
  const [days, setDays] = useState("14");
  const [letter, setLetter] = useState("");
  const [error, setError] = useState("");

  if (!job) {
    return (
      <Container className="py-16">
        <h1 className="font-display text-4xl">That brief closed</h1>
        <Link to="/jobs" className="mt-4 inline-block text-sm font-medium text-pine">
          Back to jobs
        </Link>
      </Container>
    );
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!gate("freelancer")) return;
    const amount = Number(bid);
    const timeline = Number(days);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a bid greater than zero.");
      return;
    }
    if (!Number.isFinite(timeline) || timeline <= 0) {
      setError("Enter how many days you need.");
      return;
    }
    if (letter.trim().length < 24) {
      setError("The letter needs a few sentences — what you would do first.");
      return;
    }
    const label = job.kind === "Hourly" ? `${money(amount)}/hr` : money(amount);
    setBusy(true);
    const ok = await sendProposal({
      id: `prop-${crypto.randomUUID()}`,
      jobId: job.id,
      jobTitle: job.title,
      bid: label,
      days: timeline,
      letter: letter.trim(),
      status: "Sent",
    });
    setBusy(false);
    if (!ok) return;
    setRole("freelancing");
    toast.success("Proposal sent to the client.");
    void navigate({ to: "/workspace" });
  }

  return (
    <Container className="py-8 md:py-10">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <article>
          <p className="text-sm font-medium text-pine">
            {job.category}
            {isSampleJob(job) ? <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs text-muted">Sample brief</span> : null}
          </p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="font-display text-4xl tracking-tight md:text-5xl">{job.title}</h1>
            <SaveButton pressed={saved} onClick={() => { if (!gate()) return; toggle(job.id); }} label={saved ? "Unsave job" : "Save job"} />
          </div>
          <p className="mt-3 text-sm text-muted">
            {job.client} · posted {job.posted} · {job.proposals} proposals
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-sand px-3 py-1">{job.kind}</span>
            <span className="rounded-full bg-foam px-3 py-1 text-pine">{job.experience}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-sand px-3 py-1">
              {job.paymentVerified ? <BadgeCheck className="size-3.5 text-pine" /> : null}
              {job.paymentVerified ? "Payment verified" : "Payment not verified yet"}
            </span>
            {job.milestones ? <span className="rounded-full bg-sand px-3 py-1">Milestones</span> : null}
          </div>
          <p className="mt-6 max-w-2xl text-base">{job.description}</p>
          <h2 className="mt-8 text-sm font-medium uppercase tracking-wider text-muted">Skills</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {job.skills.map((skill) => (
              <span key={skill} className="rounded-full border border-line px-3 py-1 text-sm">
                {skill}
              </span>
            ))}
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted">
            <Clock className="size-4" />
            Expected length {job.duration}
          </p>
        </article>
        <aside className="rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-20">
          <p className="text-sm text-muted">Client budget</p>
          <p className="font-display text-4xl tabular-nums">{job.budgetLabel}</p>
          {mine ? (
            <div className="mt-4 flex flex-col gap-3">
              <p className="text-sm font-medium">Proposals received ({received.length})</p>
              {received.length === 0 ? (
                <p className="text-sm text-muted">No proposals yet.</p>
              ) : (
                received.map((item) => (
                  <div key={item.id} className="rounded-xl bg-foam p-4 text-sm">
                    <p className="font-medium">
                      {item.freelancerName} · {item.bid} · {item.days} days
                    </p>
                    <p className="mt-1 text-xs text-muted">{item.status}</p>
                    <p className="mt-2">{item.letter}</p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" onClick={() => setProposalStatus(item.id, "Shortlisted")} className="tap h-9 rounded-full bg-pine px-3 text-xs font-semibold text-surface">
                        Shortlist
                      </button>
                      <button type="button" onClick={() => setProposalStatus(item.id, "Declined")} className="tap h-9 rounded-full border border-line px-3 text-xs font-medium">
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : isSampleJob(job) ? (
            <p className="mt-4 rounded-xl bg-sand p-4 text-sm text-muted">
              Sample brief from the demo catalog. There is no client behind it, so proposals cannot be sent.
            </p>
          ) : existing ? (
            <div className="mt-4 rounded-xl bg-foam p-4 text-sm">
              <p className="font-medium">Your proposal is {existing.status.toLowerCase()}</p>
              <p className="mt-1 text-muted">
                {existing.bid} · {existing.days} days
              </p>
              <p className="mt-2">{existing.letter}</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
              <label className="text-sm font-medium">
                Your bid {job.kind === "Hourly" ? "(per hour)" : "(fixed)"}
                <input
                  inputMode="decimal"
                  value={bid}
                  onChange={(event) => setBid(event.target.value)}
                  className={cn(fieldClass, "mt-1.5 w-full")}
                />
              </label>
              <label className="text-sm font-medium">
                Days to deliver
                <input
                  inputMode="numeric"
                  value={days}
                  onChange={(event) => setDays(event.target.value)}
                  className={cn(fieldClass, "mt-1.5 w-full")}
                />
              </label>
              <label className="text-sm font-medium">
                Cover letter
                <textarea
                  value={letter}
                  onChange={(event) => setLetter(event.target.value)}
                  rows={5}
                  className={cn(fieldClass, "mt-1.5 h-auto w-full py-3")}
                  placeholder="What you would do in the first week, and one project that resembles this."
                />
              </label>
              {error ? <p className="text-sm text-clay">{error}</p> : null}
              <button type="submit" disabled={busy} className="tap h-12 rounded-full bg-pine text-sm font-semibold text-surface disabled:opacity-60">
                {busy ? "Sending…" : "Submit proposal"}
              </button>
              <p className="text-xs text-muted">Applying is free in this studio. On other boards it often costs credits.</p>
            </form>
          )}
        </aside>
      </div>
    </Container>
  );
}
