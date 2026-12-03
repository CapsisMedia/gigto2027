import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { saveAccount } from "@/lib/account.functions";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useMarket } from "@/lib/market-store";
import {
  getPayoutAccountFn,
  payoutDashboardFn,
  startPayoutOnboardingFn,
  type PayoutAccountView,
} from "@/lib/payments/payments.functions";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/account")({
  head: () => ({ meta: [{ title: "Your account — Gig To Do" }] }),
  component: AccountPage,
});

type Kind = "buyer" | "freelancer" | "both";

function kindOf(buyer: boolean, freelancer: boolean): Kind {
  if (buyer && freelancer) return "both";
  if (freelancer) return "freelancer";
  return "buyer";
}

function AccountPage() {
  const { user, isPending } = useCurrentUserState();
  const account = useMarket((s) => s.account);
  const accountLoaded = useMarket((s) => s.accountLoaded);
  const applyAccount = useMarket((s) => s.applyAccount);
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("both");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!account) return;
    setName(account.displayName);
    setKind(kindOf(account.buyer, account.freelancer));
  }, [account]);

  if (isPending || (user && !accountLoaded)) {
    return (
      <Container className="py-16">
        <div className="h-40 max-w-xl animate-pulse rounded-2xl bg-sand" />
      </Container>
    );
  }
  if (!user) return <RedirectToSignIn />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    const profile = {
      displayName: name.trim(),
      buyer: kind === "buyer" || kind === "both",
      freelancer: kind === "freelancer" || kind === "both",
    };
    try {
      const saved = await saveAccount({ data: profile });
      applyAccount(saved);
      toast.success(account ? "Account updated." : "Account ready.");
      void navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the account.");
      setPending(false);
    }
  }

  return (
    <Container className="py-8 md:py-12">
      <PageIntro
        kicker="Account"
        title={account ? "Your account" : "How will you use Gig To Do?"}
        lede={
          account
            ? "You can buy, freelance, or do both. The header switch follows this choice."
            : "Pick one. You can add the other side whenever you want."
        }
      />
      <form onSubmit={(event) => void submit(event)} className="mt-8 grid max-w-xl gap-4">
        <label className="text-sm font-medium">
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={cn(fieldClass, "mt-1.5 w-full")}
            placeholder={user.displayName ?? "Your name"}
          />
        </label>
        <fieldset>
          <legend className="text-sm font-medium">Account type</legend>
          <div className="mt-2 grid gap-2">
            {(
              [
                ["buyer", "Buyer", "Hire. Post briefs, order gigs, run contests."],
                ["freelancer", "Freelancer", "Work. Offer gigs and send proposals."],
                ["both", "Both", "Switch between hiring and freelancing."],
              ] as const
            ).map(([id, title, body]) => (
              <label
                key={id}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-2xl border px-4 py-3",
                  kind === id ? "border-ink bg-foam" : "border-line bg-surface",
                )}
              >
                <input
                  type="radio"
                  name="account-kind"
                  className="mt-1 accent-pine"
                  checked={kind === id}
                  onChange={() => setKind(id)}
                />
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-muted">{body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="tap h-12 rounded-full bg-pine text-sm font-semibold text-surface disabled:opacity-60"
        >
          {pending ? "Saving…" : account ? "Save account" : "Continue"}
        </button>
      </form>
      {account?.freelancer ? <Payouts /> : null}
      <div className="mt-8 flex flex-col gap-3 text-sm">
        <Link to="/admin" className="font-medium text-pine">
          Marketplace desk
        </Link>
        <Link to="/platform" className="font-medium text-pine">
          This install
        </Link>
        <UserButton />
      </div>
    </Container>
  );
}

/** Freelancer payouts through Stripe Connect (Express dashboard). */
function Payouts() {
  const [view, setView] = useState<PayoutAccountView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void getPayoutAccountFn()
      .then(setView)
      .catch(() => setError("Could not load payout status."));
  }, []);

  async function go(kind: "onboard" | "dashboard") {
    setBusy(true);
    setError("");
    try {
      const { url } = kind === "onboard" ? await startPayoutOnboardingFn() : await payoutDashboardFn();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open Stripe.");
      setBusy(false);
    }
  }

  if (!view) return error ? <p className="mt-8 text-sm text-clay">{error}</p> : null;
  return (
    <section className="mt-10 max-w-xl rounded-2xl border border-line bg-surface p-5" data-testid="payouts">
      <h2 className="font-display text-2xl">Payouts</h2>
      {!view.stripeEnabled ? (
        <p className="mt-2 text-sm text-muted">Card payments are not set up on this site, so there are no payouts to configure.</p>
      ) : view.ready ? (
        <>
          <p className="mt-2 text-sm text-pine" data-testid="payout-ready">
            Ready. Buyers can pay your gigs by card, and your share is sent to your Stripe account when they approve a delivery.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void go("dashboard")}
            className="tap mt-4 h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
          >
            Open Stripe payouts dashboard
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">
            {view.hasAccount
              ? `Stripe still needs details before you can be paid${view.requirementsDue ? ` (${view.requirementsDue} item${view.requirementsDue === 1 ? "" : "s"} due)` : ""}. Until then buyers cannot pay your gigs by card.`
              : "To be paid for card orders, set up payouts with Stripe. Until then buyers cannot pay your gigs by card."}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void go("onboard")}
            className="tap mt-4 h-11 rounded-full bg-pine px-4 text-sm font-semibold text-surface disabled:opacity-60"
          >
            {busy ? "Opening Stripe…" : view.hasAccount ? "Continue payout setup" : "Set up payouts"}
          </button>
        </>
      )}
      {error ? <p className="mt-2 text-sm text-clay">{error}</p> : null}
    </section>
  );
}
