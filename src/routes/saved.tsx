import { createFileRoute, Link } from "@tanstack/react-router";
import { SELLERS, accountSeller, type Seller } from "@/data/catalog";
import { useAllGigs, useAllJobs } from "@/lib/market/use-listings";
import { useMarket } from "@/lib/market-store";
import { Container, PageIntro } from "@/components/bits";
import { GigCard, JobCard, TalentCard } from "@/components/cards";

export const Route = createFileRoute("/saved")({
  head: () => ({ meta: [{ title: "Saved — Gig To Do" }] }),
  component: SavedPage,
});

function SavedPage() {
  const savedGigs = useMarket((s) => s.savedGigs);
  const savedSellers = useMarket((s) => s.savedSellers);
  const savedJobs = useMarket((s) => s.savedJobs);
  const allGigs = useAllGigs();
  const allJobs = useAllJobs();
  const gigs = allGigs.filter((gig) => savedGigs.includes(gig.id));
  const people = [
    ...savedSellers.map((id) => accountSeller(id)).filter((seller): seller is Seller => Boolean(seller)),
    ...SELLERS.filter((seller) => savedSellers.includes(seller.id)),
  ];
  const jobs = allJobs.filter((job) => savedJobs.includes(job.id));
  const empty = gigs.length + people.length + jobs.length === 0;

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Shortlist"
        title="Saved for later"
        lede="Hearts on a gig, a person, or a brief land here. They stay on this browser."
      />
      {empty ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-sm text-muted">
          Nothing saved yet.{" "}
          <Link to="/gigs" className="font-medium text-pine">
            Start with gigs
          </Link>
          .
        </p>
      ) : null}
      {gigs.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-display text-2xl">Gigs</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gigs.map((gig) => (
              <GigCard key={gig.id} gig={gig} />
            ))}
          </div>
        </section>
      ) : null}
      {people.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-2xl">People</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {people.map((seller) => (
              <TalentCard key={seller.id} seller={seller} />
            ))}
          </div>
        </section>
      ) : null}
      {jobs.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-2xl">Briefs</h2>
          <div className="mt-4 flex flex-col gap-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </section>
      ) : null}
    </Container>
  );
}
