import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SELLERS } from "@/data/catalog";
import { TALENT_FIT } from "@/lib/ops";
import { useMarket } from "@/lib/market-store";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { TalentCard } from "@/components/cards";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/talent/")({
  head: () => ({ meta: [{ title: "Talent — Gig To Do" }] }),
  component: TalentPage,
});

function TalentPage() {
  const q = useMarket((s) => s.browse.q);
  const cat = useMarket((s) => s.browse.cat);
  const ops = useMarket((s) => s.ops);
  const setBrowse = useMarket((s) => s.setBrowse);
  const [openOnly, setOpenOnly] = useState(false);
  const [ceiling, setCeiling] = useState(0);
  const [strong, setStrong] = useState(false);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    const suspended = new Set(
      Object.entries(ops.userStatus)
        .filter(([, standing]) => standing === "Suspended")
        .map(([id]) => id),
    );
    const needles = cat === "All" ? [] : (TALENT_FIT[cat] ?? [cat.toLowerCase()]);
    return SELLERS.filter((seller) => {
      if (suspended.has(seller.id)) return false;
      if (needles.length > 0) {
        const hay = `${seller.title} ${seller.skills.join(" ")} ${seller.bio}`.toLowerCase();
        if (!needles.some((needle) => hay.includes(needle))) return false;
      }
      if (openOnly && !seller.available) return false;
      if (ceiling > 0 && seller.hourly > ceiling) return false;
      if (strong && seller.success < 98) return false;
      if (!query) return true;
      const hay = `${seller.name} ${seller.title} ${seller.skills.join(" ")} ${seller.bio} ${seller.location}`.toLowerCase();
      return query.split(/\s+/).every((word) => hay.includes(word));
    }).sort((a, b) => Number(b.available) - Number(a.available) || b.success - a.success);
  }, [q, openOnly, ceiling, strong, cat, ops]);

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="People, not packages"
        title="Hire the specialist"
        lede="Job success, an hourly rate, and a bio that says what they refuse to do. Invite them to a brief from their profile."
      />
      <div className="mt-6 flex flex-col gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["All", ...ops.categories.filter((row) => !row.hidden).map((row) => row.name)].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setBrowse({ cat: name })}
              className={cn("h-10 shrink-0 rounded-full px-3 text-sm font-medium", cat === name ? "bg-ink text-paper" : "border border-line bg-surface")}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 md:flex-row">
        <input
          value={q}
          onChange={(event) => setBrowse({ q: event.target.value })}
          placeholder="Search skills or cities"
          aria-label="Search talent"
          className={cn(fieldClass, "flex-1")}
        />
        <select className={fieldClass} value={ceiling} onChange={(event) => setCeiling(Number(event.target.value))} aria-label="Hourly ceiling">
          <option value={0}>Any rate</option>
          <option value={50}>Up to $50/hr</option>
          <option value={80}>Up to $80/hr</option>
          <option value={100}>Up to $100/hr</option>
        </select>
        <button type="button" aria-pressed={openOnly} onClick={() => setOpenOnly((v) => !v)} className={cn("h-11 rounded-xl px-3 text-sm font-medium", openOnly ? "bg-pine text-surface" : "border border-line bg-surface")}>
          Available
        </button>
        <button type="button" aria-pressed={strong} onClick={() => setStrong((v) => !v)} className={cn("h-11 rounded-xl px-3 text-sm font-medium", strong ? "bg-ink text-paper" : "border border-line bg-surface")}>
          98%+ success
        </button>
        </div>
      </div>
      <p className="mt-5 text-sm text-muted tabular-nums">{list.length} specialists</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {list.map((seller) => (
          <div key={seller.id}>
            <TalentCard seller={seller} />
            {ops.userStatus[seller.id] === "Warned" ? (
              <p className="mt-1 text-xs font-medium text-clay">Warned by the marketplace</p>
            ) : null}
          </div>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No one fits. Loosen the rate or turn off availability.</p>
      ) : null}
    </Container>
  );
}
