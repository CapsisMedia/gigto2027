import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CATEGORIES, type Category, type Gig } from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass, Field, PageIntro } from "@/components/bits";

export const Route = createFileRoute("/new/gig")({
  head: () => ({ meta: [{ title: "Offer a gig — Gig To Do" }] }),
  component: NewGigPage,
});

function NewGigPage() {
  const navigate = useNavigate();
  const refreshMarket = useMarket((s) => s.refreshMarket);
  const [busy, setBusy] = useState(false);
  const setRole = useMarket((s) => s.setRole);
  const allowed = useMarket((s) => s.ops.permissions.freelancersOfferGigs);
  const auto = useMarket((s) => s.ops.config.autoApproveListings);
  const gate = useGateAction();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("Design");
  const [about, setAbout] = useState("");
  const [basic, setBasic] = useState("120");
  const [standard, setStandard] = useState("280");
  const [premium, setPremium] = useState("640");
  const [days, setDays] = useState("5");
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!gate("freelancer")) return;
    if (!allowed) {
      setError("This marketplace is not accepting new gigs. An operator can turn that back on.");
      return;
    }
    const prices = [Number(basic), Number(standard), Number(premium)];
    const start = Number(days);
    if (title.trim().length < 8) {
      setError("Give the gig a specific title — what the buyer receives.");
      return;
    }
    if (about.trim().length < 24) {
      setError("Say what is included and what you will not do.");
      return;
    }
    if (prices.some((price) => !Number.isFinite(price) || price <= 0) || !Number.isFinite(start) || start <= 0) {
      setError("Prices and delivery days need to be real numbers.");
      return;
    }
    const id = `gig-${crypto.randomUUID().slice(0, 8)}`;
    const names = ["Basic", "Standard", "Premium"] as const;
    const gig: Gig = {
      id,
      sellerId: "me",
      title: title.trim(),
      category,
      blurb: about.trim().slice(0, 140),
      about: about.trim(),
      tags: [category.toLowerCase(), "custom"],
      rating: 0,
      reviews: 0,
      orders: 0,
      packages: names.map((name, index) => ({
        name,
        price: prices[index] ?? prices[0],
        days: start + index * 2,
        revisions: index === 2 ? "Unlimited" : String(index + 1),
        includes: [
          `${name} delivery in ${start + index * 2} days`,
          index === 0 ? "One core deliverable" : "Everything in the tier below, plus more scope",
          "Files you can keep",
        ],
      })) as Gig["packages"],
    };
    setBusy(true);
    void (async () => {
      try {
        const { publishGigFn } = await import("@/lib/market/market.functions");
        const saved = await publishGigFn({ data: { gig } });
        await refreshMarket();
        setRole("freelancing");
        toast.success(auto ? "Gig is live in Explore." : "Gig saved. It stays hidden until an operator approves it.");
        void navigate({ to: "/gigs/$gigId", params: { gigId: saved.id } });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not publish the gig.");
      } finally {
        setBusy(false);
      }
    })();
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Freelancing"
        title="Offer a gig"
        lede="Buyers pick a tier. Write the prices so the jump in scope is obvious."
      />
      <form onSubmit={submit} className="mt-8 grid max-w-2xl gap-4">
        <Field label="Title">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} placeholder="A homepage rewrite with the copy included" />
        </Field>
        <Field label="Category">
          <select value={category} onChange={(event) => setCategory(event.target.value as Category)} className={fieldClass}>
            {CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="What the buyer gets">
          <textarea value={about} onChange={(event) => setAbout(event.target.value)} rows={5} className={`${fieldClass} h-auto py-3`} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Basic $">
            <input inputMode="decimal" value={basic} onChange={(event) => setBasic(event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Standard $">
            <input inputMode="decimal" value={standard} onChange={(event) => setStandard(event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Premium $">
            <input inputMode="decimal" value={premium} onChange={(event) => setPremium(event.target.value)} className={fieldClass} />
          </Field>
        </div>
        <Field label="Basic delivery, in days">
          <input inputMode="numeric" value={days} onChange={(event) => setDays(event.target.value)} className={fieldClass} />
        </Field>
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        <button type="submit" disabled={busy} className="tap h-12 rounded-full bg-pine text-sm font-semibold text-surface disabled:opacity-60">
          {busy ? "Publishing…" : "Publish gig"}
        </button>
      </form>
    </Container>
  );
}
