import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Briefcase,
  Compass,
  Inbox,
  Menu,
  Plus,
  Users,
  X,
} from "lucide-react";
import { Toaster } from "sonner";
import { Container } from "@/components/bits";
import { StudioSync } from "@/components/studio-sync";
import { cn } from "@/lib/cn";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useMarket, type Role } from "@/lib/market-store";

const NAV = [
  { to: "/gigs", label: "Gigs" },
  { to: "/talent", label: "Talent" },
  { to: "/jobs", label: "Jobs" },
  { to: "/saved", label: "Saved" },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const role = useMarket((s) => s.role);
  const setRole = useMarket((s) => s.setRole);
  const account = useMarket((s) => s.account);
  const accountLoaded = useMarket((s) => s.accountLoaded);
  const hintHidden = useMarket((s) => s.hintHidden);
  const hideHint = useMarket((s) => s.hideHint);
  const unread = useMarket((s) => s.threads.filter((thread) => thread.unread).length);
  const notices = useMarket((s) => s.notices.filter((notice) => !notice.read).length + s.serverNotices.filter((notice) => !notice.read).length);
  const ops = useMarket((s) => s.ops);
  const [open, setOpen] = useState(false);
  const { user, isPending } = useCurrentUserState();
  const both = Boolean(account?.buyer && account?.freelancer);
  const cta =
    account?.freelancer && !account.buyer
      ? { to: "/new/gig" as const, label: "Offer a gig" }
      : account?.buyer && !account.freelancer
        ? { to: "/new/job" as const, label: "Post a job" }
        : role === "hiring"
          ? { to: "/new/job" as const, label: "Post a job" }
          : { to: "/new/gig" as const, label: "Offer a gig" };

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    document.documentElement.dataset.brand = ops.brand === "studio" ? "" : ops.brand;
  }, [ops.brand]);

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <Container className="flex h-16 items-center gap-3">
          <Link to="/" className="flex items-center gap-2" aria-label="Gig To Do home">
            <Mark />
            <span className="font-display text-xl tracking-tight">
              {ops.brandName === "Gig To Do" ? (
                <>
                  Gig <span className="italic text-pine">to</span> Do
                </>
              ) : (
                ops.brandName
              )}
            </span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "rounded-full px-3 py-2 text-sm font-medium",
                  path.startsWith(item.to) ? "bg-sand text-ink" : "text-muted hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {both ? <RoleSwitch role={role} onChange={setRole} className="hidden md:flex" /> : null}
            {account && !both ? (
              <span className="hidden h-9 items-center rounded-full bg-sand px-3 text-sm font-medium md:inline-flex">
                {account.buyer ? "Buyer" : "Freelancer"}
              </span>
            ) : null}
            <Link
              to="/notifications"
              className="relative hidden size-11 items-center justify-center rounded-full border border-line bg-surface sm:inline-flex"
              aria-label={notices ? `Notifications, ${notices} new` : "Notifications"}
            >
              <Bell className="size-4" strokeWidth={1.75} />
              {notices > 0 ? <span className="absolute right-2 top-2 size-2 rounded-full bg-clay" /> : null}
            </Link>
            <Link
              to="/inbox"
              className="relative hidden size-11 items-center justify-center rounded-full border border-line bg-surface sm:inline-flex"
              aria-label={unread ? `Inbox, ${unread} unread` : "Inbox"}
            >
              <Inbox className="size-4" strokeWidth={1.75} />
              {unread > 0 ? (
                <span className="absolute right-2 top-2 size-2 rounded-full bg-clay" />
              ) : null}
            </Link>
            {user ? (
              <Link
                to={cta.to}
                className="tap hidden h-11 items-center gap-1.5 rounded-full bg-pine px-4 text-sm font-semibold text-surface sm:inline-flex"
              >
                <Plus className="size-4" strokeWidth={2} />
                {cta.label}
              </Link>
            ) : null}
            <AuthSlot pending={isPending} />
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-surface lg:hidden"
              aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </Container>
        {open ? (
          <div className="border-t border-line bg-paper lg:hidden">
            <Container className="flex flex-col gap-1 py-3">
              {[...NAV, { to: "/inbox" as const, label: "Inbox" }, { to: "/notifications" as const, label: "Notifications" }, { to: "/requests" as const, label: "Requests" }, { to: "/workspace" as const, label: "Workspace" }, { to: "/admin" as const, label: "Desk" }].map(
                (item) => (
                  <Link key={item.to} to={item.to} className="rounded-xl px-3 py-3 text-base font-medium">
                    {item.label}
                  </Link>
                ),
              )}
              {both ? <RoleSwitch role={role} onChange={setRole} className="my-2 flex w-full" /> : null}
              <Link
                to={user ? cta.to : "/login"}
                className="mt-1 inline-flex h-11 items-center justify-center rounded-full bg-pine text-sm font-semibold text-surface"
              >
                {user ? cta.label : "Create account"}
              </Link>
            </Container>
          </div>
        ) : null}
      </header>

      {ops.announcement ? (
        <div className="border-b border-line bg-foam">
          <Container className="py-3 text-sm">{ops.announcement}</Container>
        </div>
      ) : null}
      {!hintHidden && !user && !isPending && path === "/" ? (
        <div className="border-b border-line bg-foam">
          <Container className="flex items-start justify-between gap-4 py-3 text-sm">
            <p>
              <span className="font-medium">Create an account</span>{" "}
              <span className="text-muted">as a buyer, a freelancer, or both. Orders stay with that account.</span>
            </p>
            <button type="button" className="shrink-0 font-medium text-pine" onClick={hideHint}>
              Dismiss
            </button>
          </Container>
        </div>
      ) : null}
      {user && accountLoaded && !account && path !== "/account" && path !== "/login" ? (
        <div className="border-b border-line bg-foam">
          <Container className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <p>Finish your account. Choose buyer, freelancer, or both.</p>
            <Link to="/account" className="font-medium text-pine">
              Choose
            </Link>
          </Container>
        </div>
      ) : null}

      <main>{children}</main>

      <footer className="mt-16 border-t border-line">
        <Container className="grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl">
              Gig <span className="italic text-pine">to</span> Do
            </p>
            <p className="mt-2 max-w-xs text-sm text-muted">
              Buy a packaged outcome, hire a person, or run a small contest. One studio for all three.
            </p>
            <p className="mt-3 max-w-xs text-sm text-muted">
              Created by{" "}
              <a href="https://capsismedia.com" className="font-medium text-pine hover:underline">
                CapsisMedia
              </a>
            </p>
          </div>
          <FooterCol title="Buy" links={[["/gigs", "Explore gigs"], ["/categories", "Categories"], ["/talent", "Find talent"], ["/requests", "Custom requests"]]} />
          <FooterCol title="Work" links={[["/jobs", "Open jobs"], ["/new/gig", "Offer a gig"], ["/workspace", "Workspace"], ["/disputes", "Disputes"]]} />
          <FooterCol title="You" links={[["/notifications", "Notifications"], ["/inbox", "Inbox"], ["/admin", "Marketplace desk"], ["/platform", "This install"]]} />
        </Container>
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper md:hidden"
        aria-label="Mobile"
      >
        <div className="grid grid-cols-5">
          <Tab to="/gigs" label="Gigs" active={path.startsWith("/gigs")}>
            <Compass className="size-5" strokeWidth={1.75} />
          </Tab>
          <Tab to="/talent" label="Talent" active={path.startsWith("/talent")}>
            <Users className="size-5" strokeWidth={1.75} />
          </Tab>
          <Tab to="/jobs" label="Jobs" active={path.startsWith("/jobs") || path.startsWith("/contests")}>
            <Briefcase className="size-5" strokeWidth={1.75} />
          </Tab>
          <Tab to="/inbox" label="Inbox" active={path.startsWith("/inbox")}>
            <span className="relative">
              <Inbox className="size-5" strokeWidth={1.75} />
              {unread > 0 ? <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-clay" /> : null}
            </span>
          </Tab>
          <Tab to="/workspace" label="Studio" active={path.startsWith("/workspace") || path.startsWith("/new")}>
            <span className="font-display text-sm italic">You</span>
          </Tab>
        </div>
      </nav>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "var(--color-surface)",
            color: "var(--color-ink)",
            border: "1px solid var(--color-line)",
            fontFamily: "var(--font-sans)",
          },
        }}
      />
      <StudioSync />
    </div>
  );
}

function AuthSlot({ pending }: { pending: boolean }) {
  if (pending) return <div className="size-11 animate-pulse rounded-full bg-sand" />;
  return (
    <>
      <SignedOut>
        <Link
          to="/login"
          className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold"
        >
          Sign in
        </Link>
      </SignedOut>
      <SignedIn>
        <Link to="/account" className="inline-flex h-11 items-center px-1 text-sm font-medium text-pine">
          Account
        </Link>
      </SignedIn>
      <UserButton />
    </>
  );
}

function RoleSwitch({
  role,
  onChange,
  className,
}: {
  role: Role;
  onChange: (role: Role) => void;
  className?: string;
}) {
  return (
    <div className={cn("rounded-full bg-sand p-1", className)} role="group" aria-label="Your side of the marketplace">
      {(["hiring", "freelancing"] as const).map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={role === item}
          onClick={() => onChange(item)}
          className={cn(
            "h-9 flex-1 rounded-full px-3 text-sm font-medium",
            role === item ? "bg-ink text-paper" : "text-muted",
          )}
        >
          {item === "hiring" ? "Buyer" : "Freelancer"}
        </button>
      ))}
    </div>
  );
}

function Tab({
  to,
  label,
  active,
  children,
}: {
  to: "/gigs" | "/talent" | "/jobs" | "/inbox" | "/workspace";
  label: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium",
        active ? "text-pine" : "text-muted",
      )}
    >
      {children}
      {label}
    </Link>
  );
}

function FooterCol({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{title}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map(([to, label]) => (
          <li key={label}>
            <Link to={to} className="hover:text-pine">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-pine" />
      <path
        d="M9 11.5h14M9 16h10M9 20.5h7"
        className="stroke-surface"
        fill="none"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M20 18.5l2.2 2.2 4-4.4"
        className="stroke-clay"
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
