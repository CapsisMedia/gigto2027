import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Clock, MapPin, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import {
  findGig,
  getSeller,
  isSampleGig,
  money,
  reviewsForGig,
  type PackageTier,
} from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { feeFor } from "@/lib/ops";
import { useGateAction } from "@/lib/use-gate-action";
import {
  Container,
  fieldClass,
  hashId,
  LevelMark,
  Monogram,
  Poster,
  SaveButton,
  Stars,
} from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/gigs/$gigId")({
  head: () => ({ meta: [{ title: "Gig — Gig To Do" }] }),
  component: GigPage,
});

function GigPage() {
  const { gigId } = Route.useParams();
  const myGigs = useMarket((s) => s.myGigs);
  const marketGigs = useMarket((s) => s.marketGigs);
  const gig = findGig(gigId, [...myGigs, ...marketGigs]);
  const saved = useMarket((s) => s.savedGigs.includes(gigId));
  const toggle = useMarket((s) => s.toggleGig);
  const refreshMarket = useMarket((s) => s.refreshMarket);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const gate = useGateAction();
  const you = useMarket((s) => s.account?.displayName);
  const ops = useMarket((s) => s.ops);
  const written = useMarket((s) => s.reviews);
  const [tierName, setTierName] = useState<PackageTier["name"]>("Standard");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  if (!gig) {
    return (
      <Container className="py-16">
        <h1 className="font-display text-4xl">That gig is gone</h1>
        <Link to="/gigs" className="mt-4 inline-flex text-sm font-medium text-pine">
          Back to gigs
        </Link>
      </Container>
    );
  }

  const sellerBase = getSeller(gig.sellerId);
  const seller = gig.sellerId === "me" ? { ...sellerBase, name: you || "You" } : sellerBase;
  const tier = gig.packages.find((item) => item.name === tierName) ?? gig.packages[1];
  const fee = feeFor(tier.price, ops.buyerFeePct);
  const sample = isSampleGig(gig);
  const own = gig.sellerId === "me";
  const reviews = [
    ...written
      .filter((review) => review.gigId === gig.id)
      .map((review) => ({ ...review, country: "This account" })),
    ...reviewsForGig(gig.id),
  ];

  const confirm = () => {
    if (!gate("buyer")) return;
    const trimmed = note.trim();
    if (trimmed.length < 12) {
      setError("Add a short requirement — at least a sentence about what done looks like.");
      return;
    }
    setBusy(true);
    void (async () => {
      try {
        const { createOrderFn } = await import("@/lib/market/market.functions");
        const { id } = await createOrderFn({ data: { gigId: gig.id, packageName: tier.name, note: trimmed } });
        await refreshMarket();
        setOpen(false);
        setNote("");
        toast.success(
          sample
            ? "Sample order recorded. No payment is taken for sample listings."
            : "Order placed. Pay by card on the order page; the payment is held until you accept the delivery.",
        );
        void navigate({ to: "/orders/$orderId", params: { orderId: id } });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not place the order.");
      } finally {
        setBusy(false);
      }
    })();
  }

  const picker = (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="grid grid-cols-3 gap-1 rounded-full bg-sand p-1" role="tablist" aria-label="Package">
        {gig.packages.map((item) => (
          <button
            key={item.name}
            type="button"
            role="tab"
            aria-selected={tier.name === item.name}
            onClick={() => setTierName(item.name)}
            className={cn(
              "h-10 rounded-full text-sm font-medium",
              tier.name === item.name ? "bg-ink text-paper" : "text-muted",
            )}
          >
            {item.name}
          </button>
        ))}
      </div>
      <p className="mt-4 font-display text-4xl tabular-nums">{money(tier.price)}</p>
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex items-center gap-2">
          <Clock className="size-4 text-pine" strokeWidth={1.75} />
          {tier.days}-day delivery
        </li>
        <li className="flex items-center gap-2">
          <RefreshCw className="size-4 text-pine" strokeWidth={1.75} />
          {tier.revisions} revisions
        </li>
        {tier.includes.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-pine" strokeWidth={1.75} />
            {item}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className="tap mt-5 flex h-12 w-full items-center justify-center rounded-full bg-pine text-sm font-semibold text-surface"
      >
        Continue · {money(tier.price)}
      </button>
      <p className="mt-3 text-center text-xs text-muted">
        {sample
          ? "Sample listing: orders show how the flow works; no payment is taken."
          : "Card payments are held by the platform until you accept the delivery."}
      </p>
    </div>
  );

  return (
    <Container className="py-6 md:py-10">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="overflow-hidden rounded-2xl border border-line lg:col-start-1">
          <div className="aspect-[16/9]">
            <Poster title={gig.title} category={gig.category} seed={hashId(gig.id)} large />
          </div>
        </div>
        <div className="lg:col-start-1">
          <p className="text-sm font-medium text-pine">
            {gig.category}
            {sample ? <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs text-muted">Sample listing</span> : null}
          </p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="font-display text-4xl tracking-tight md:text-5xl">{gig.title}</h1>
            <SaveButton
              pressed={saved}
              onClick={() => {
                if (!gate()) return;
                toggle(gig.id);
              }}
              label={saved ? "Unsave gig" : "Save gig"}
            />
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Stars value={gig.rating} />
            <span className="font-medium tabular-nums">{gig.rating.toFixed(1)}</span>
            <span className="text-muted tabular-nums">({gig.reviews} reviews)</span>
            <span className="text-muted">· {gig.orders} orders</span>
          </p>
          <Link
            to="/talent/$sellerId"
            params={{ sellerId: seller.id }}
            className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3"
          >
            <Monogram name={seller.name} className="size-11 text-sm" />
            <span>
              <span className="block font-medium">{seller.name}</span>
              <span className="text-sm text-muted">
                {seller.title} · {seller.location}
              </span>
              <LevelMark level={seller.level} />
            </span>
          </Link>
        </div>
        <aside className="lg:sticky lg:top-20 lg:col-start-2 lg:row-span-3 lg:row-start-1">{picker}</aside>
        <div className="lg:col-start-1">
          <h2 className="font-display text-2xl">About this gig</h2>
          <p className="mt-3 max-w-2xl text-base text-muted">{gig.about}</p>
          <p className="mt-3 text-sm text-muted">{gig.blurb}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {gig.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-sand px-3 py-1 text-xs font-medium">
                {tag}
              </span>
            ))}
          </div>
          <h2 className="mt-10 font-display text-2xl">Questions, answered</h2>
          <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
            <Faq q="Who owns the files?" a="You do, once the order is marked completed. Drafts stay with the seller until then." />
            <Faq q="What if it misses?" a="Open a dispute from the order, or request a revision. The note and any shared files stay attached." />
            <Faq q="Can I hire them hourly instead?" a="Open their profile and invite them to a job. Packages are for a known deliverable." />
          </div>
          <h2 className="mt-10 font-display text-2xl">Reviews</h2>
          {reviews.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No public reviews yet. New offers start here.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {reviews.map((review) => (
                <li key={review.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">
                      {review.author}{" "}
                      <span className="font-normal text-muted">· {review.country}</span>
                    </p>
                    <span className="text-xs text-muted">{review.when}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <Stars value={review.rating} />
                    <span className="text-xs text-muted">{review.packageName}</span>
                  </div>
                  <p className="mt-2 text-sm">{review.text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="font-display text-2xl">Place this order</Dialog.Title>
              <Dialog.Close className="inline-flex size-11 items-center justify-center rounded-full border border-line" aria-label="Close">
                <X className="size-4" />
              </Dialog.Close>
            </div>
            <Dialog.Description className="mt-2 text-sm text-muted">
              {tier.name} with {seller.name} · {money(tier.price)} · {tier.days} days. Describe what done looks like.
            </Dialog.Description>
            <label className="mt-4 flex flex-col gap-1.5 text-sm font-medium" htmlFor="req">
              Requirement
              <textarea
                id="req"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={4}
                className={cn(fieldClass, "h-auto py-3")}
                placeholder="The mark has to work in one color on a paper bag."
              />
            </label>
            {error ? <p className="mt-2 text-sm text-clay">{error}</p> : null}
            <button
              type="button"
              onClick={confirm}
              disabled={busy || own}
              className="tap mt-4 disabled:opacity-60 flex h-12 w-full items-center justify-center rounded-full bg-pine text-sm font-semibold text-surface"
            >
              {own ? "This is your gig" : busy ? "Placing…" : `Order ${tier.name}`}
            </button>
            <p className="mt-3 flex items-center gap-2 text-xs text-muted">
              <MapPin className="size-3.5" />
              Package {money(tier.price)} plus a {ops.buyerFeePct}% buyer fee ({money(fee)}).{" "}
              {sample ? "Sample listing: no payment is taken." : "You pay by card on the order page after ordering."}
            </p>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Container>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="group px-4 py-3">
      <summary className="cursor-pointer list-none font-medium">
        {q}
      </summary>
      <p className="mt-2 text-sm text-muted">{a}</p>
    </details>
  );
}
