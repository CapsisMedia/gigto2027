import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { toast } from "sonner";
import { accountSeller, getSeller, gigsBySeller, money, reviewsForSeller, SELLERS } from "@/data/catalog";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, LevelMark, Monogram, SaveButton, Stars } from "@/components/bits";
import { GigCard } from "@/components/cards";

export const Route = createFileRoute("/talent/$sellerId")({
  head: () => ({ meta: [{ title: "Profile — Gig To Do" }] }),
  component: SellerPage,
});

function SellerPage() {
  const { sellerId } = Route.useParams();
  const navigate = useNavigate();
  const myGigs = useMarket((s) => s.myGigs);
  const marketGigs = useMarket((s) => s.marketGigs);
  const written = useMarket((s) => s.reviews);
  const myJobs = useMarket((s) => s.myJobs);
  const saved = useMarket((s) => s.savedSellers.includes(sellerId));
  const toggle = useMarket((s) => s.toggleSeller);
  const ensureThread = useMarket((s) => s.ensureThread);
  const gate = useGateAction();
  const [open, setOpen] = useState(false);

  const isAccount = Boolean(accountSeller(sellerId));
  const known = sellerId === "me" || isAccount || SELLERS.some((seller) => seller.id === sellerId);
  if (!known) {
    return (
      <Container className="py-16">
        <h1 className="font-display text-4xl">No profile here</h1>
        <Link to="/talent" className="mt-4 inline-block text-sm font-medium text-pine">
          Browse talent
        </Link>
      </Container>
    );
  }

  const seller = getSeller(sellerId);
  const gigs = gigsBySeller(sellerId, myGigs, marketGigs);
  const gigIds = new Set(gigs.map((gig) => gig.id));
  const reviews = isAccount || sellerId === "me"
    ? written.filter((review) => gigIds.has(review.gigId))
    : reviewsForSeller(sellerId);

  return (
    <Container className="py-8 md:py-10">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <div className="flex items-start gap-4">
            <Monogram name={seller.name} className="size-16 text-xl" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-4xl tracking-tight">{seller.name}</h1>
              <p className="text-muted">{seller.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <LevelMark level={seller.level} />
                <span className="text-muted">{seller.location}</span>
                <span className="text-muted">· since {seller.since}</span>
              </div>
            </div>
            <SaveButton
              pressed={saved}
              onClick={() => {
                if (!gate()) return;
                toggle(seller.id);
              }}
              label={saved ? "Unsave profile" : "Save profile"}
            />
          </div>
          <p className="mt-5 max-w-2xl text-base">{seller.bio}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {seller.skills.map((skill) => (
              <span key={skill} className="rounded-full bg-sand px-3 py-1 text-sm">
                {skill}
              </span>
            ))}
          </div>
          <h2 className="mt-10 font-display text-2xl">Gigs</h2>
          {gigs.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No packaged gigs yet. Invite them onto a brief instead.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {gigs.map((gig) => (
                <GigCard key={gig.id} gig={gig} />
              ))}
            </div>
          )}
          <h2 className="mt-10 font-display text-2xl">Notes from clients</h2>
          <ul className="mt-3 space-y-3">
            {reviews.length === 0 ? (
              <li className="text-sm text-muted">No reviews yet.</li>
            ) : (
              reviews.map((review) => (
                <li key={review.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex items-center gap-2">
                    <Stars value={review.rating} />
                    <span className="text-sm font-medium">{review.author}</span>
                    <span className="text-xs text-muted">{review.when}</span>
                  </div>
                  <p className="mt-2 text-sm">{review.text}</p>
                </li>
              ))
            )}
          </ul>
        </div>
        <aside className="h-fit rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-20">
          {isAccount ? (
            <p className="text-sm text-muted">
              Member{seller.since ? ` since ${seller.since}` : ""}
              {seller.reviews ? ` · ${seller.rating.toFixed(1)} from ${seller.reviews} reviews` : " · no reviews yet"}
            </p>
          ) : (
            <>
              <p className="font-display text-4xl tabular-nums">
                {money(seller.hourly)}
                <span className="text-base text-muted">/hr</span>
              </p>
              <p className="mt-2 text-sm text-muted">{seller.success}% job success · replies in {seller.response}</p>
              <p className="mt-1 text-sm">{seller.available ? "Open for a brief this week." : "Booked this week. You can still invite."}</p>
              <p className="mt-3 text-sm text-muted">{seller.languages.join(" · ")}</p>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              if (!gate("buyer")) return;
              setOpen(true);
            }}
            className="tap mt-5 flex h-12 w-full items-center justify-center rounded-full bg-pine text-sm font-semibold text-surface"
          >
            Invite to a job
          </button>
          <Link to="/new/job" className="mt-3 block text-center text-sm font-medium text-pine">
            Or post a new brief
          </Link>
        </aside>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[80vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between">
              <Dialog.Title className="font-display text-2xl">Invite {seller.name}</Dialog.Title>
              <Dialog.Close className="inline-flex size-11 items-center justify-center rounded-full border border-line" aria-label="Close">
                <X className="size-4" />
              </Dialog.Close>
            </div>
            <Dialog.Description className="mt-2 text-sm text-muted">
              Pick one of your briefs. This saves an invite note in your inbox; send them the brief link so they can propose.
            </Dialog.Description>
            {myJobs.length === 0 ? (
              <p className="mt-4 text-sm">
                You have not posted a brief yet.{" "}
                <Link to="/new/job" className="font-medium text-pine">
                  Post one
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {myJobs.map((job) => (
                  <li key={job.id}>
                    <button
                      type="button"
                      className="tap w-full rounded-xl border border-line px-4 py-3 text-left"
                      onClick={() => {
                        ensureThread({
                          id: `th-${seller.id}-${job.id}`,
                          name: seller.name,
                          context: `Invite · ${job.title}`,
                          unread: false,
                          messages: [
                            {
                              id: `inv-${Date.now()}`,
                              from: "me",
                              text: `I'd like you to look at “${job.title}” (${job.budgetLabel}).`,
                              at: "Just now",
                            },
                          ],
                        });
                        setOpen(false);
                        toast.success(`Invite note saved for ${seller.name}`);
                        void navigate({ to: "/inbox" });
                      }}
                    >
                      <span className="block font-medium">{job.title}</span>
                      <span className="text-sm text-muted">{job.budgetLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Container>
  );
}
