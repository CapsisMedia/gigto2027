import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { GIGS, JOBS, SELLERS, money } from "@/data/catalog";
import { useAllGigs, useAllJobs } from "@/lib/market/use-listings";
import { feeFor } from "@/lib/ops";
import { useMarket } from "@/lib/market-store";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { cn } from "@/lib/cn";
import { getPaymentSetup } from "@/lib/payments/payments.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Desk — Gig To Do" }] }),
  component: AdminPage,
});

const SECTIONS = [
  ["overview", "Dashboard"],
  ["users", "Users"],
  ["accounts", "Account moderation"],
  ["listings", "Listings"],
  ["categories", "Categories"],
  ["content", "Content"],
  ["config", "Configuration"],
  ["fees", "Fees"],
  ["payments", "Payments"],
  ["reports", "Reports"],
  ["analytics", "Analytics"],
  ["email", "Email"],
  ["brand", "Branding"],
  ["permissions", "Permissions"],
  ["activity", "Activity"],
] as const;

type Section = (typeof SECTIONS)[number][0];

function AdminPage() {
  const { user, isPending } = useCurrentUserState();
  const accountLoaded = useMarket((s) => s.accountLoaded);
  const ops = useMarket((s) => s.ops);
  const patchOps = useMarket((s) => s.patchOps);
  const hasOperator = useMarket((s) => s.hasOperator);
  const [section, setSection] = useState<Section>("overview");

  if (isPending || !accountLoaded) {
    return (
      <Container className="py-16">
        <div className="h-8 w-40 animate-pulse rounded-full bg-sand" />
      </Container>
    );
  }
  if (!user) return <RedirectToSignIn />;

  if (!ops.operator && hasOperator) {
    return (
      <Container className="py-8 md:py-12">
        <PageIntro
          kicker="Marketplace desk"
          title="This marketplace already has an operator"
          lede="Only the operator account can open the desk. If you run this install, set ADMIN_EMAIL on the server to your account's email and claim it again (see INSTALL.md)."
        />
        <button
          type="button"
          className="tap mt-6 h-12 rounded-full border border-line px-5 text-sm font-medium"
          onClick={() => patchOps({ operator: true }, "Claimed the marketplace desk")}
        >
          Claim with ADMIN_EMAIL
        </button>
      </Container>
    );
  }

  if (!ops.operator) {
    return (
      <Container className="py-8 md:py-12">
        <PageIntro
          kicker="Marketplace desk"
          title="Someone has to run this install"
          lede="Claim the desk to moderate people and listings, set fees, settle disputes and refunds, and change how the marketplace looks. The first account to claim it becomes the site operator (or the account whose email matches ADMIN_EMAIL)."
        />
        <button
          type="button"
          className="tap mt-6 h-12 rounded-full bg-pine px-5 text-sm font-semibold text-surface"
          onClick={() => patchOps({ operator: true }, "Claimed the marketplace desk")}
        >
          Claim the desk
        </button>
      </Container>
    );
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro kicker={ops.brandName} title="Marketplace desk" lede="Administration for this install. Changes are saved in the site settings and apply to every visitor." />
      <div className="mt-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
        <div className="flex gap-2 overflow-x-auto pb-3 lg:flex-col lg:overflow-visible lg:pb-0">
          {SECTIONS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={cn(
                "h-10 shrink-0 rounded-full px-3 text-left text-sm font-medium lg:h-11 lg:rounded-xl",
                section === id ? "bg-ink text-paper" : "border border-line bg-surface lg:border-0",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="min-w-0">
          {section === "overview" ? <Overview /> : null}
          {section === "users" ? <Users /> : null}
          {section === "accounts" ? <Accounts /> : null}
          {section === "listings" ? <Listings /> : null}
          {section === "categories" ? <Categories /> : null}
          {section === "content" ? <Content /> : null}
          {section === "config" ? <Config /> : null}
          {section === "fees" ? <Fees /> : null}
          {section === "payments" ? <Payments /> : null}
          {section === "reports" ? <Reports /> : null}
          {section === "analytics" ? <Analytics /> : null}
          {section === "email" ? <Email /> : null}
          {section === "brand" ? <Brand /> : null}
          {section === "permissions" ? <Permissions /> : null}
          {section === "activity" ? <ActivityLog /> : null}
        </div>
      </div>
    </Container>
  );
}

function Panel({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-3xl">{title}</h2>
      <p className="mt-2 max-w-xl text-sm text-muted">{lede}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Overview() {
  const stats = useMarket((s) => s.siteStats);
  const disputes = useMarket((s) => s.disputes);
  const users = useMarket((s) => s.adminUsers.length);
  const hidden = useMarket((s) => s.ops.hiddenListings.length);
  const allGigs = useAllGigs();
  const cards = [
    ["Accounts", String(users)],
    ["Orders", String(stats?.orders ?? 0)],
    ["Paid by card", String(stats?.paidOrders ?? 0)],
    ["Held for approval", String(stats?.held ?? 0)],
    ["Paid out", String(stats?.released ?? 0)],
    ["Refunded", String(stats?.refunded ?? 0)],
    ["Open disputes", String(disputes.filter((item) => item.status === "Open" || item.status === "In review").length)],
    ["Hidden listings", String(hidden)],
    ["Member gigs", String(allGigs.length - GIGS.length)],
  ];
  return (
    <Panel title="Dashboard" lede="A snapshot of this install from the database. Sample catalog listings are not counted as member gigs.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="font-display text-3xl tabular-nums">{value}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Users() {
  const status = useMarket((s) => s.ops.userStatus);
  const users = useMarket((s) => s.adminUsers);
  return (
    <Panel title="Users" lede="Every account registered on this install. Standing is changed under account moderation.">
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {users.map((person) => (
          <li key={person.key} className="flex items-center justify-between gap-3 px-4 py-3">
            <span>
              <span className="block font-medium">{person.name}</span>
              <span className="text-sm text-muted">
                {person.email} · joined {person.joined}
              </span>
            </span>
            <span className="text-sm">{status[person.key] ?? "Active"}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Accounts() {
  const status = useMarket((s) => s.ops.userStatus);
  const setStanding = useMarket((s) => s.setUserStanding);
  const users = useMarket((s) => s.adminUsers);
  const rows = [
    ...users.map((user) => ({ id: user.key, name: `${user.name} · ${user.email}` })),
    ...SELLERS.map((seller) => ({ id: seller.id, name: `${seller.name} (sample profile)` })),
  ];
  return (
    <Panel title="Account moderation" lede="Warn a person or suspend them. Suspended accounts cannot place orders or publish, and their listings leave browse.">
      <ul className="flex flex-col gap-3">
        {rows.map((row) => {
          const standing = status[row.id] ?? "Active";
          return (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className="font-medium">{row.name}</span>
              <span className="flex gap-2">
                {(["Active", "Warned", "Suspended"] as const).map((next) => (
                  <button
                    key={next}
                    type="button"
                    aria-pressed={standing === next}
                    onClick={() => setStanding(row.id, next)}
                    className={cn("h-10 rounded-full px-3 text-sm", standing === next ? "bg-ink text-paper" : "border border-line")}
                  >
                    {next}
                  </button>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Listings() {
  const hidden = useMarket((s) => s.ops.hiddenListings);
  const toggle = useMarket((s) => s.toggleListing);
  const allGigs = useAllGigs();
  const allJobs = useAllJobs();
  const sampleGigs = new Set(GIGS.map((gig) => gig.id));
  const sampleJobs = new Set(JOBS.map((job) => job.id));
  const rows = [
    ...allGigs.map((gig) => ({ id: gig.id, title: gig.title, kind: sampleGigs.has(gig.id) ? "Gig · sample" : "Gig" })),
    ...allJobs.map((job) => ({ id: job.id, title: job.title, kind: sampleJobs.has(job.id) ? "Job · sample" : "Job" })),
  ];
  return (
    <Panel title="Listing moderation" lede="Hide a gig or a job. Hidden listings disappear for everyone except their owner and you, and cannot be ordered, until you restore them.">
      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const off = hidden.includes(row.id);
          return (
            <li key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
              <span>
                <span className="text-xs font-medium text-pine">{row.kind}</span>
                <span className="block text-sm">{row.title}</span>
              </span>
              <button type="button" className="h-10 shrink-0 rounded-full border border-line px-3 text-sm" onClick={() => toggle(row.id, !off)}>
                {off ? "Restore" : "Hide"}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Categories() {
  const categories = useMarket((s) => s.ops.categories);
  const patchOps = useMarket((s) => s.patchOps);
  const [draft, setDraft] = useState("");
  const [target, setTarget] = useState(categories[0]?.name ?? "Design");

  function save(next: typeof categories, action: string) {
    patchOps({ categories: next }, action);
  }

  return (
    <Panel title="Categories" lede="Hide a category or add a subcategory. Browse and custom requests use this list.">
      <ul className="flex flex-col gap-3">
        {categories.map((row) => (
          <li key={row.name} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">{row.name}</span>
              <button
                type="button"
                className="h-10 rounded-full border border-line px-3 text-sm"
                onClick={() =>
                  save(
                    categories.map((item) => (item.name === row.name ? { ...item, hidden: !item.hidden } : item)),
                    itemAction(row.name, row.hidden),
                  )
                }
              >
                {row.hidden ? "Show" : "Hide"}
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">{row.subs.join(" · ")}</p>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          const name = draft.trim();
          if (name.length < 2) return;
          save(
            categories.map((row) => (row.name === target ? { ...row, subs: [...row.subs, name] } : row)),
            `Added subcategory ${name} under ${target}`,
          );
          setDraft("");
        }}
      >
        <select value={target} onChange={(event) => setTarget(event.target.value)} className={fieldClass} aria-label="Category">
          {categories.map((row) => (
            <option key={row.name}>{row.name}</option>
          ))}
        </select>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="New subcategory" className={fieldClass} />
        <button type="submit" className="tap h-11 rounded-full bg-pine px-4 text-sm font-semibold text-surface">
          Add
        </button>
      </form>
    </Panel>
  );
}

function itemAction(name: string, hidden: boolean) {
  return hidden ? `Showed ${name}` : `Hid ${name}`;
}

function Content() {
  const ops = useMarket((s) => s.ops);
  const patchOps = useMarket((s) => s.patchOps);
  return (
    <Panel title="Content" lede="The homepage headline, the lede under it, and the announcement bar.">
      <label className="block text-sm font-medium">
        Headline
        <input
          value={ops.homeHeadline}
          onChange={(event) => patchOps({ homeHeadline: event.target.value })}
          className={cn(fieldClass, "mt-1.5")}
        />
      </label>
      <label className="mt-3 block text-sm font-medium">
        Lede
        <textarea
          value={ops.homeLede}
          onChange={(event) => patchOps({ homeLede: event.target.value })}
          rows={3}
          className={cn(fieldClass, "mt-1.5 h-auto py-3")}
        />
      </label>
      <label className="mt-3 block text-sm font-medium">
        Announcement
        <input
          value={ops.announcement}
          onChange={(event) => patchOps({ announcement: event.target.value })}
          placeholder="Leave empty to hide the bar"
          className={cn(fieldClass, "mt-1.5")}
        />
      </label>
      <button type="button" className="mt-3 text-sm text-pine" onClick={() => patchOps({ announcement: ops.announcement }, "Updated homepage content")}>
        Record this edit
      </button>
    </Panel>
  );
}

function Config() {
  const config = useMarket((s) => s.ops.config);
  const patchOps = useMarket((s) => s.patchOps);
  return (
    <Panel title="Configuration" lede="Rules that are not fees and not branding.">
      <Toggle
        label="Require a verified payment method on new jobs"
        on={config.requireVerifiedPayment}
        onChange={(requireVerifiedPayment) =>
          patchOps({ config: { ...config, requireVerifiedPayment } }, "Updated payment verification rule")
        }
      />
      <Toggle
        label="Auto-approve new listings"
        on={config.autoApproveListings}
        onChange={(autoApproveListings) =>
          patchOps({ config: { ...config, autoApproveListings } }, "Updated listing approval")
        }
      />
      <label className="mt-4 block text-sm font-medium">
        Dispute window, days
        <input
          type="number"
          min={1}
          max={60}
          value={config.disputeWindowDays}
          onChange={(event) =>
            patchOps({ config: { ...config, disputeWindowDays: Number(event.target.value) || 1 } }, "Updated dispute window")
          }
          className={cn(fieldClass, "mt-1.5 max-w-xs")}
        />
      </label>
    </Panel>
  );
}

function Fees() {
  const ops = useMarket((s) => s.ops);
  const patchOps = useMarket((s) => s.patchOps);
  const sample = 200;
  return (
    <Panel title="Commission and fees" lede="The buyer fee is added to what the buyer pays; the commission is kept from the freelancer’s payout. Both are fixed on each order when it is placed. A $200 gig is the example.">
      <label className="block text-sm font-medium">
        Freelancer commission %
        <input
          type="number"
          min={0}
          max={40}
          value={ops.commissionPct}
          onChange={(event) => patchOps({ commissionPct: clampPct(event.target.value) }, "Updated commission")}
          className={cn(fieldClass, "mt-1.5 max-w-xs")}
        />
      </label>
      <label className="mt-3 block text-sm font-medium">
        Buyer fee %
        <input
          type="number"
          min={0}
          max={40}
          value={ops.buyerFeePct}
          onChange={(event) => patchOps({ buyerFeePct: clampPct(event.target.value) }, "Updated buyer fee")}
          className={cn(fieldClass, "mt-1.5 max-w-xs")}
        />
      </label>
      <p className="mt-4 text-sm text-muted tabular-nums">
        On {money(sample)}: commission {money(feeFor(sample, ops.commissionPct))}, buyer fee {money(feeFor(sample, ops.buyerFeePct))}.
      </p>
    </Panel>
  );
}

function Payments() {
  const payments = useMarket((s) => s.ops.payments);
  const patchOps = useMarket((s) => s.patchOps);
  function save(next: typeof payments, action: string) {
    patchOps({ payments: next }, action);
  }
  return (
    <Panel
      title="Payments"
      lede="Card turns Stripe card checkout on or off for buyers. Orders that are not paid by card are recorded only: the site does not hold or pay out money for them."
    >
      <Toggle label="Card (Stripe)" on={payments.card} onChange={(card) => save({ ...payments, card }, "Card payments toggled")} />
      <StripeStatus />
    </Panel>
  );
}

function StripeStatus() {
  const [setup, setSetup] = useState<Awaited<ReturnType<typeof getPaymentSetup>> | null>(null);
  useEffect(() => {
    void getPaymentSetup()
      .then(setSetup)
      .catch(() => undefined);
  }, []);
  if (!setup) return null;
  return (
    <div className="mt-5 rounded-xl border border-line px-4 py-3 text-sm">
      <p className="font-medium">Stripe card payments</p>
      <p className="mt-1 text-muted">
        {setup.cardEnabled
          ? "On. Buyers pay on the order page; the payment is held on the platform account until they approve the delivery, then the freelancer’s share is transferred to their connected Stripe account."
          : "Off. Set STRIPE_SECRET_KEY on the server to turn card payments on (see INSTALL.md)."}
      </p>
      <p className="mt-1 text-muted">
        Webhook {setup.webhookEnabled ? "secret is set" : "secret is not set (STRIPE_WEBHOOK_SECRET)"}. Endpoint:{" "}
        <code className="break-all">{setup.webhookUrl}</code>
      </p>
      <p className="mt-1 text-muted">
        Connect events {setup.connectWebhookEnabled ? "secret is set" : "secret is not set (STRIPE_CONNECT_WEBHOOK_SECRET)"}. Endpoint:{" "}
        <code className="break-all">{setup.connectWebhookUrl}</code>
      </p>
      <p className="mt-1 text-muted">
        Email {setup.emailEnabled ? "is sent through your SMTP server." : "is off: SMTP_HOST is not set, so notices stay in the app."}
      </p>
    </div>
  );
}

function Reports() {
  const stats = useMarket((s) => s.siteStats);
  const cents = (value: number) => money(value / 100);
  const rows = [
    ["Card-paid order volume (packages)", cents(stats?.grossCents ?? 0)],
    ["Buyer fees on card-paid orders", cents(stats?.feeCents ?? 0)],
    ["Commission on card-paid orders", cents(stats?.commissionCents ?? 0)],
    ["Orders (all)", String(stats?.orders ?? 0)],
    ["Disputes", String(stats?.disputes ?? 0)],
  ];
  return (
    <Panel title="Reports" lede="Totals from the database for orders whose card payment is settled (not refunded). Stripe’s own fees are not included; see your Stripe Dashboard.">
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b border-line">
              <th className="py-3 font-medium">{label}</th>
              <td className="py-3 text-right tabular-nums">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function Analytics() {
  const stats = useMarket((s) => s.siteStats);
  const orders = stats?.orders ?? 0;
  const proposals = stats?.proposals ?? 0;
  const paid = stats?.paidOrders ?? 0;
  const disputes = stats?.disputes ?? 0;
  const max = Math.max(orders, proposals, paid, disputes, 1);
  const bars = [
    ["Orders", orders],
    ["Paid by card", paid],
    ["Proposals", proposals],
    ["Disputes", disputes],
  ] as const;
  return (
    <Panel title="Analytics" lede="Counts, not a vanity chart. The bar is the share of the busiest line.">
      <ul className="space-y-3">
        {bars.map(([label, value]) => (
          <li key={label}>
            <div className="flex justify-between text-sm">
              <span>{label}</span>
              <span className="tabular-nums">{value}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-sand">
              <div className="h-2 rounded-full bg-pine" style={{ width: `${(value / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Email() {
  const email = useMarket((s) => s.ops.email);
  const patchOps = useMarket((s) => s.patchOps);
  const [smtp, setSmtp] = useState<boolean | null>(null);
  useEffect(() => {
    void getPaymentSetup()
      .then((setup) => setSmtp(setup.emailEnabled))
      .catch(() => undefined);
  }, []);
  function save(next: typeof email, action: string) {
    patchOps({ email: next }, action);
  }
  return (
    <Panel
      title="Email"
      lede="Which events are emailed to the people involved. Mail goes out through the SMTP server set in SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM (see INSTALL.md)."
    >
      {smtp === false ? (
        <p className="mb-3 rounded-xl bg-sand px-4 py-3 text-sm">SMTP is not configured on the server, so no email is sent. Notices still appear in the app.</p>
      ) : null}
      <Toggle label="Orders and payments" on={email.orders} onChange={(orders) => save({ ...email, orders }, "Order email toggled")} />
      <Toggle label="Messages" on={email.messages} onChange={(messages) => save({ ...email, messages }, "Message email toggled")} />
      <Toggle label="Disputes" on={email.disputes} onChange={(disputes) => save({ ...email, disputes }, "Dispute email toggled")} />
      <Toggle label="Proposals" on={email.requests} onChange={(requests) => save({ ...email, requests }, "Request email toggled")} />
      <label className="mt-4 block text-sm font-medium">
        From name
        <input value={email.fromName} onChange={(event) => save({ ...email, fromName: event.target.value }, "Updated from-name")} className={cn(fieldClass, "mt-1.5")} />
      </label>
    </Panel>
  );
}

function Brand() {
  const ops = useMarket((s) => s.ops);
  const patchOps = useMarket((s) => s.patchOps);
  return (
    <Panel title="Branding" lede="Name, tagline, and accent. The accent swaps the green used for actions.">
      <label className="block text-sm font-medium">
        Marketplace name
        <input value={ops.brandName} onChange={(event) => patchOps({ brandName: event.target.value })} className={cn(fieldClass, "mt-1.5")} />
      </label>
      <label className="mt-3 block text-sm font-medium">
        Tagline
        <input value={ops.tagline} onChange={(event) => patchOps({ tagline: event.target.value })} className={cn(fieldClass, "mt-1.5")} />
      </label>
      <div className="mt-4 flex gap-2" role="group" aria-label="Accent">
        {(
          [
            ["studio", "Studio green"],
            ["ink", "Ink"],
            ["clay", "Clay"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={ops.brand === id}
            onClick={() => patchOps({ brand: id }, `Accent set to ${label}`)}
            className={cn("h-11 rounded-full px-4 text-sm font-medium", ops.brand === id ? "bg-ink text-paper" : "border border-line")}
          >
            {label}
          </button>
        ))}
      </div>
      <Link to="/" className="mt-4 inline-flex text-sm font-medium text-pine">
        See it on the homepage
      </Link>
    </Panel>
  );
}

function Permissions() {
  const permissions = useMarket((s) => s.ops.permissions);
  const patchOps = useMarket((s) => s.patchOps);
  const items = [
    ["buyersPostJobs", "Buyers can post jobs"],
    ["freelancersOfferGigs", "Freelancers can offer gigs"],
    ["contests", "Contests are open"],
    ["customRequests", "Custom requests are open"],
    ["reviews", "Buyers can review completed orders"],
  ] as const;
  return (
    <Panel title="Permissions" lede="Turn a door off and the form refuses the action.">
      {items.map(([key, label]) => (
        <Toggle
          key={key}
          label={label}
          on={permissions[key]}
          onChange={(on) => patchOps({ permissions: { ...permissions, [key]: on } }, `${label}: ${on ? "on" : "off"}`)}
        />
      ))}
    </Panel>
  );
}

function ActivityLog() {
  const activity = useMarket((s) => s.ops.activity);
  return (
    <Panel title="Activity" lede="What the desk changed. Newest first.">
      {activity.length === 0 ? (
        <p className="text-sm text-muted">No desk actions yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {activity.map((item) => (
            <li key={item.id} className="px-4 py-3 text-sm">
              <span className="font-medium">{item.actor}</span> {item.action}
              <span className="text-muted"> · {item.at}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className="mt-2 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm"
    >
      <span>{label}</span>
      <span className={cn("rounded-full px-2 py-1 text-xs font-medium", on ? "bg-foam text-pine" : "bg-sand text-muted")}>
        {on ? "On" : "Off"}
      </span>
    </button>
  );
}

function clampPct(value: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(40, Math.max(0, Math.round(n)));
}
