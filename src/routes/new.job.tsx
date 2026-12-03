import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CATEGORIES, type Category, type Experience, type Job } from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass, Field, PageIntro } from "@/components/bits";

export const Route = createFileRoute("/new/job")({
  head: () => ({ meta: [{ title: "Post a job — Gig To Do" }] }),
  component: NewJobPage,
});

function NewJobPage() {
  const navigate = useNavigate();
  const refreshMarket = useMarket((s) => s.refreshMarket);
  const [busy, setBusy] = useState(false);
  const setRole = useMarket((s) => s.setRole);
  const account = useMarket((s) => s.account);
  const canPost = useMarket((s) => s.ops.permissions.buyersPostJobs);
  const mustVerify = useMarket((s) => s.ops.config.requireVerifiedPayment);
  const gate = useGateAction();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("Development");
  const [kind, setKind] = useState<Job["kind"]>("Fixed");
  const [budget, setBudget] = useState("2500");
  const [experience, setExperience] = useState<Experience>("Intermediate");
  const [skills, setSkills] = useState("React, Writing");
  const [description, setDescription] = useState("");
  const [milestones, setMilestones] = useState(true);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!gate("buyer")) return;
    if (!canPost) {
      setError("Buyers cannot post briefs right now. An operator turned that off.");
      return;
    }
    if (mustVerify && !verified) {
      setError("This marketplace requires a verified payment method before a brief goes up.");
      return;
    }
    const amount = Number(budget);
    if (title.trim().length < 8) {
      setError("Name the work, not the role. “Redesign signup” beats “Designer needed”.");
      return;
    }
    if (description.trim().length < 24) {
      setError("Say what exists today and what you will accept as done.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Add a budget.");
      return;
    }
    const id = `job-${crypto.randomUUID().slice(0, 8)}`;
    const label = kind === "Hourly" ? `$${amount}/hr` : `$${amount.toLocaleString("en-US")}`;
    const job: Job = {
      id,
      title: title.trim(),
      client: account?.displayName || "You",
      category,
      kind,
      budgetLabel: label,
      budgetSort: amount,
      posted: "Just now",
      proposals: 0,
      description: description.trim(),
      skills: skills
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean)
        .slice(0, 6),
      experience,
      duration: "To be agreed",
      paymentVerified: mustVerify ? verified : true,
      milestones,
    };
    setBusy(true);
    void (async () => {
      try {
        const { postJobFn } = await import("@/lib/market/market.functions");
        const saved = await postJobFn({ data: { job } });
        await refreshMarket();
        setRole("hiring");
        toast.success("Brief is on the board.");
        void navigate({ to: "/jobs/$jobId", params: { jobId: saved.id } });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not publish the brief.");
      } finally {
        setBusy(false);
      }
    })();
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Hiring"
        title="Post a brief"
        lede="People propose a bid and a letter. Invite someone you already trust from their profile."
      />
      <form onSubmit={submit} className="mt-8 grid max-w-2xl gap-4">
        <Field label="Title">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} placeholder="Rewrite the onboarding emails" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category">
            <select value={category} onChange={(event) => setCategory(event.target.value as Category)} className={fieldClass}>
              {CATEGORIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Experience">
            <select value={experience} onChange={(event) => setExperience(event.target.value as Experience)} className={fieldClass}>
              <option>Entry</option>
              <option>Intermediate</option>
              <option>Expert</option>
            </select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Budget type">
            <select value={kind} onChange={(event) => setKind(event.target.value as Job["kind"])} className={fieldClass}>
              <option>Fixed</option>
              <option>Hourly</option>
            </select>
          </Field>
          <Field label={kind === "Hourly" ? "Hourly rate $" : "Budget $"}>
            <input inputMode="decimal" value={budget} onChange={(event) => setBudget(event.target.value)} className={fieldClass} />
          </Field>
        </div>
        <Field label="Skills, separated by commas">
          <input value={skills} onChange={(event) => setSkills(event.target.value)} className={fieldClass} />
        </Field>
        <Field label="Description">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={6} className={`${fieldClass} h-auto py-3`} />
        </Field>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={milestones} onChange={(event) => setMilestones(event.target.checked)} className="size-4 accent-pine" />
          Pay in milestones
        </label>
        {mustVerify ? (
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} className="size-4 accent-pine" />
            I have a verified payment method on this install
          </label>
        ) : null}
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        <button type="submit" disabled={busy} className="tap h-12 rounded-full bg-pine text-sm font-semibold text-surface disabled:opacity-60">
          {busy ? "Publishing…" : "Publish brief"}
        </button>
      </form>
    </Container>
  );
}
