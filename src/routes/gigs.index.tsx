import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getSeller, minDays, minPrice, type Level } from "@/data/catalog";
import { subcategoryFor } from "@/lib/ops";
import { useMarket } from "@/lib/market-store";
import { useAllGigs } from "@/lib/market/use-listings";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { GigCard } from "@/components/cards";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/gigs/")({
  head: () => ({ meta: [{ title: "Gigs — Gig To Do" }] }),
  component: GigsPage,
});

const LEVELS: Array<Level | "Any level"> = ["Any level", "New", "Rising", "Pro", "Top Rated"];

function GigsPage() {
  const allGigs = useAllGigs();
  const q = useMarket((s) => s.browse.q);
  const cat = useMarket((s) => s.browse.cat);
  const sub = useMarket((s) => s.browse.sub);
  const ops = useMarket((s) => s.ops);
  const setBrowse = useMarket((s) => s.setBrowse);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("Any level");
  const [fast, setFast] = useState(false);
  const [ceiling, setCeiling] = useState(0);
  const [sort, setSort] = useState<"Featured" | "Price" | "Rating" | "Orders">("Featured");

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    const hiddenCats = new Set(ops.categories.filter((row) => row.hidden).map((row) => row.name));
    const hiddenIds = new Set(ops.hiddenListings);
    const suspended = new Set(
      Object.entries(ops.userStatus)
        .filter(([, standing]) => standing === "Suspended")
        .map(([id]) => id),
    );
    let items = allGigs.filter(
      (gig) => !hiddenCats.has(gig.category) && !hiddenIds.has(gig.id) && !suspended.has(gig.sellerId),
    );
    if (cat !== "All") items = items.filter((gig) => gig.category === cat);
    if (sub) items = items.filter((gig) => subcategoryFor(gig.category, gig.id, gig.tags, ops.categories) === sub);
    if (level !== "Any level") items = items.filter((gig) => getSeller(gig.sellerId).level === level);
    if (fast) items = items.filter((gig) => minDays(gig) <= 5);
    if (ceiling > 0) items = items.filter((gig) => minPrice(gig) <= ceiling);
    if (query) {
      items = items.filter((gig) => {
        const seller = getSeller(gig.sellerId);
        const hay = `${gig.title} ${gig.blurb} ${gig.tags.join(" ")} ${gig.category} ${seller.name} ${seller.skills.join(" ")}`.toLowerCase();
        return query.split(/\s+/).every((word) => hay.includes(word));
      });
    }
    const ranked = [...items];
    if (sort === "Price") ranked.sort((a, b) => minPrice(a) - minPrice(b));
    if (sort === "Rating") ranked.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
    if (sort === "Orders") ranked.sort((a, b) => b.orders - a.orders);
    return ranked;
  }, [allGigs, q, cat, sub, level, fast, ceiling, sort, ops]);

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Fixed price"
        title="Gigs with the scope written down"
        lede="Every offer has a basic, standard, and premium tier. Filter by who is selling and how fast it starts."
      />
      <div className="mt-6 flex flex-col gap-3">
        <label className="sr-only" htmlFor="gig-q">
          Search gigs
        </label>
        <input
          id="gig-q"
          value={q}
          onChange={(event) => setBrowse({ q: event.target.value })}
          placeholder="Search gigs, skills, or names"
          className={fieldClass}
        />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["All", ...ops.categories.filter((row) => !row.hidden).map((row) => row.name)].map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setBrowse({ cat: category, sub: "" })}
              className={cn(
                "h-10 shrink-0 rounded-full px-3 text-sm font-medium",
                cat === category ? "bg-ink text-paper" : "border border-line bg-surface",
              )}
            >
              {category}
            </button>
          ))}
        </div>
        {cat !== "All" ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setBrowse({ sub: "" })}
              className={cn("h-10 shrink-0 rounded-full px-3 text-sm", sub === "" ? "bg-pine text-surface" : "border border-line bg-surface")}
            >
              All {cat}
            </button>
            {(ops.categories.find((row) => row.name === cat)?.subs ?? []).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setBrowse({ sub: name })}
                className={cn("h-10 shrink-0 rounded-full px-3 text-sm", sub === name ? "bg-pine text-surface" : "border border-line bg-surface")}
              >
                {name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <select className={fieldClass} value={level} onChange={(event) => setLevel(event.target.value as (typeof LEVELS)[number])} aria-label="Seller level">
            {LEVELS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            value={ceiling}
            onChange={(event) => setCeiling(Number(event.target.value))}
            aria-label="Maximum starting price"
          >
            <option value={0}>Any price</option>
            <option value={100}>Under $100</option>
            <option value={300}>Under $300</option>
            <option value={800}>Under $800</option>
          </select>
          <select className={fieldClass} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sort gigs">
            <option>Featured</option>
            <option>Price</option>
            <option>Rating</option>
            <option>Orders</option>
          </select>
          <button
            type="button"
            aria-pressed={fast}
            onClick={() => setFast((value) => !value)}
            className={cn(
              "h-11 rounded-xl px-3 text-sm font-medium",
              fast ? "bg-pine text-surface" : "border border-line bg-surface",
            )}
          >
            Starts within 5 days
          </button>
        </div>
      </div>
      <p className="mt-5 text-sm text-muted tabular-nums">{list.length} gigs</p>
      {list.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-line bg-surface px-5 py-10 text-center text-sm text-muted">
          Nothing matches. Clear a filter or try a broader word — brand, edit, copy.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((gig) => (
            <GigCard key={gig.id} gig={gig} />
          ))}
        </div>
      )}
    </Container>
  );
}
