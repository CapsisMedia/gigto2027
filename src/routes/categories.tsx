import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { subcategoryFor } from "@/lib/ops";
import { useMarket } from "@/lib/market-store";
import { useAllGigs, useAllJobs } from "@/lib/market/use-listings";
import { CategoryIcon, Container, PageIntro } from "@/components/bits";
import type { Category } from "@/data/catalog";

export const Route = createFileRoute("/categories")({
  head: () => ({ meta: [{ title: "Categories — Gig To Do" }] }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const navigate = useNavigate();
  const ops = useMarket((s) => s.ops);
  const setBrowse = useMarket((s) => s.setBrowse);
  const allGigs = useAllGigs();
  const allJobs = useAllJobs();

  function open(cat: string, sub = "") {
    setBrowse({ q: "", cat, sub });
    void navigate({ to: "/gigs" });
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Directory"
        title="Categories and subcategories"
        lede="Every gig, job, and custom request sits in one category and one narrower lane. Hidden categories stay out of browse until an operator turns them back on."
      />
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {ops.categories.map((row) => {
          const gigs = allGigs.filter((gig) => gig.category === row.name);
          const jobs = allJobs.filter((job) => job.category === row.name);
          return (
            <article key={row.name} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={() => open(row.name)} className="inline-flex items-center gap-2 text-left">
                  <CategoryIcon category={row.name as Category} className="size-4 text-pine" />
                  <span className="font-display text-2xl">{row.name}</span>
                </button>
                {row.hidden ? <span className="text-xs font-medium text-clay">Hidden</span> : null}
              </div>
              <p className="mt-1 text-sm text-muted tabular-nums">
                {gigs.length} gigs · {jobs.length} jobs
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {row.subs.map((sub) => {
                  const count = gigs.filter(
                    (gig) => subcategoryFor(gig.category, gig.id, gig.tags, ops.categories) === sub,
                  ).length;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => open(row.name, sub)}
                      className="h-10 rounded-full border border-line px-3 text-sm"
                    >
                      {sub}
                      <span className="ml-2 text-muted tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </Container>
  );
}
