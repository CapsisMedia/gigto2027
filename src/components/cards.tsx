import { Link } from "@tanstack/react-router";
import { Clock, MapPin, MessageSquare } from "lucide-react";
import {
  getSeller,
  isSampleGig,
  isSampleJob,
  SELLERS,
  minDays,
  minPrice,
  money,
  type Gig,
  type Job,
  type Seller,
} from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import {
  hashId,
  LevelMark,
  Monogram,
  Poster,
  SaveButton,
  Stars,
} from "@/components/bits";

/** Marks listings from the built-in demo catalog (no real account behind them). */
export function SampleTag() {
  return <span className="ml-1 inline-block rounded-full bg-sand px-2 py-0.5 text-[10px] font-medium text-muted">Sample</span>;
}

export function GigCard({ gig }: { gig: Gig }) {
  const saved = useMarket((s) => s.savedGigs.includes(gig.id));
  const toggle = useMarket((s) => s.toggleGig);
  const gate = useGateAction();
  const you = useMarket((s) => s.account?.displayName);
  const seller = gig.sellerId === "me" ? { ...getSeller("me"), name: you || "You" } : getSeller(gig.sellerId);
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-ink">
      <Link
        to="/gigs/$gigId"
        params={{ gigId: gig.id }}
        className="absolute inset-0 z-10"
        aria-label={gig.title}
      />
      <div className="pointer-events-none aspect-[5/4]">
        <Poster title={gig.title} category={gig.category} seed={hashId(gig.id)} />
      </div>
      <div className="pointer-events-none flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <Monogram name={seller.name} className="size-7 text-xs" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{seller.name}</p>
            <LevelMark level={seller.level} />
            {isSampleGig(gig) ? <SampleTag /> : null}
          </div>
        </div>
        <h2 className="line-clamp-2 text-base font-medium leading-snug">{gig.title}</h2>
        <div className="mt-auto flex items-end justify-between gap-3 pt-1">
          <p className="flex items-center gap-1 text-sm text-muted">
            <Stars value={gig.rating} />
            <span className="tabular-nums">{gig.rating.toFixed(1)}</span>
            <span className="tabular-nums">({gig.reviews})</span>
          </p>
          <p className="text-right">
            <span className="block text-xs text-muted">From</span>
            <span className="font-display text-xl tabular-nums leading-none">{money(minPrice(gig))}</span>
          </p>
        </div>
        <p className="text-xs text-muted">{minDays(gig)}-day start · {gig.orders} orders</p>
      </div>
      <div className="absolute right-3 top-3 z-20">
        <SaveButton
          pressed={saved}
          onClick={() => {
            if (!gate()) return;
            toggle(gig.id);
          }}
          label={saved ? `Unsave ${gig.title}` : `Save ${gig.title}`}
        />
      </div>
    </article>
  );
}

export function TalentCard({ seller }: { seller: Seller }) {
  const saved = useMarket((s) => s.savedSellers.includes(seller.id));
  const toggle = useMarket((s) => s.toggleSeller);
  const gate = useGateAction();
  return (
    <article className="relative flex h-full flex-col rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-ink">
      <Link
        to="/talent/$sellerId"
        params={{ sellerId: seller.id }}
        className="absolute inset-0 z-10"
        aria-label={seller.name}
      />
      <div className="pointer-events-none flex items-start gap-3">
        <Monogram name={seller.name} className="size-12 text-base" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="truncate font-medium">{seller.name}</h2>
          </div>
          <p className="truncate text-sm text-muted">{seller.title}</p>
          <LevelMark level={seller.level} />
          {SELLERS.some((item) => item.id === seller.id) ? <SampleTag /> : null}
        </div>
      </div>
      <p className="pointer-events-none mt-3 line-clamp-3 text-sm text-muted">{seller.bio}</p>
      <div className="pointer-events-none mt-3 flex flex-wrap gap-1.5">
        {seller.skills.slice(0, 3).map((skill) => (
          <span key={skill} className="rounded-full bg-sand px-2.5 py-1 text-xs">
            {skill}
          </span>
        ))}
      </div>
      <div className="pointer-events-none mt-4 flex items-end justify-between">
        <p className="text-sm text-muted">
          <MapPin className="mr-1 inline size-3.5" strokeWidth={1.75} aria-hidden />
          {seller.location}
          <span className="mx-1.5">·</span>
          {seller.success}% success
        </p>
        <p className="text-right">
          <span className="font-display text-xl tabular-nums leading-none">{money(seller.hourly)}</span>
          <span className="text-xs text-muted">/hr</span>
        </p>
      </div>
      <p className="pointer-events-none mt-2 text-xs text-muted">
        <span
          className={
            seller.available ? "mr-1 inline-block size-1.5 rounded-full bg-pine" : "mr-1 inline-block size-1.5 rounded-full bg-clay"
          }
          aria-hidden
        />
        {seller.available ? "Available" : "Booked this week"}
      </p>
      <div className="absolute right-3 top-3 z-20">
        <SaveButton
          pressed={saved}
          onClick={() => {
            if (!gate()) return;
            toggle(seller.id);
          }}
          label={saved ? `Unsave ${seller.name}` : `Save ${seller.name}`}
        />
      </div>
    </article>
  );
}

export function JobCard({ job }: { job: Job }) {
  const saved = useMarket((s) => s.savedJobs.includes(job.id));
  const toggle = useMarket((s) => s.toggleJob);
  const gate = useGateAction();
  return (
    <article className="relative rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-ink md:p-5">
      <Link
        to="/jobs/$jobId"
        params={{ jobId: job.id }}
        className="absolute inset-0 z-10"
        aria-label={job.title}
      />
      <div className="pointer-events-none flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 pr-12">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full bg-sand px-2.5 py-1">{job.kind}</span>
            <span className="rounded-full bg-foam px-2.5 py-1 text-pine">{job.experience}</span>
            {isSampleJob(job) ? <SampleTag /> : null}
            {job.paymentVerified ? (
              <span className="text-pine">Payment verified</span>
            ) : (
              <span className="text-muted">Payment not verified</span>
            )}
          </div>
          <h2 className="mt-2 text-lg font-medium leading-snug">{job.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {job.client} · {job.category} · {job.posted}
          </p>
          <p className="mt-2 line-clamp-2 text-sm text-muted">{job.description}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {job.skills.map((skill) => (
              <span key={skill} className="rounded-full border border-line px-2.5 py-1 text-xs">
                {skill}
              </span>
            ))}
          </div>
        </div>
        <div className="pointer-events-none shrink-0 text-left md:text-right">
          <p className="font-display text-2xl tabular-nums leading-none">{job.budgetLabel}</p>
          <p className="mt-2 flex items-center gap-1 text-sm text-muted md:justify-end">
            <MessageSquare className="size-3.5" strokeWidth={1.75} aria-hidden />
            {job.proposals} proposals
          </p>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted md:justify-end">
            <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
            {job.duration}
          </p>
        </div>
      </div>
      <div className="absolute right-3 top-3 z-20">
        <SaveButton
          pressed={saved}
          onClick={() => {
            if (!gate()) return;
            toggle(job.id);
          }}
          label={saved ? `Unsave ${job.title}` : `Save ${job.title}`}
        />
      </div>
    </article>
  );
}
