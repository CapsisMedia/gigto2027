/**
 * Shared marketplace data in Postgres: gigs, jobs, proposals, orders, order
 * messages, disputes and reviews. Every rule that matters (who may see or
 * change what, prices, fees, moderation) is enforced here, never in the browser.
 */
import { randomUUID } from "node:crypto";
import { getSql } from "@/lib/db";
import { CATEGORIES, GIGS, JOBS, type Gig, type Job, type Seller } from "@/data/catalog";
import type { Dispute, Notice, Ops, OrderFile, UserStanding, WrittenReview } from "@/lib/ops";
import type { Order, OrderMessage, OrderStatus, Proposal, ReceivedProposal } from "@/lib/market-store";
import { priceOrder } from "@/lib/payments/stripe-core";
import {
  blockPayout,
  getOrderRow,
  paymentForOrder,
  refundCardPayment,
  releasePayout,
  unblockPayout,
  type OrderRow,
} from "@/lib/payments/stripe.server";
import { notify } from "./notify.server";
import { accountKey, assertActive, loadSite, requireOperator } from "./site.server";

type GigRow = { id: string; seller_id: string; data: string };
type JobRow = { id: string; client_id: string; data: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function profileOf(userId: string): Promise<{ name: string; buyer: boolean; freelancer: boolean } | null> {
  const sql = await getSql();
  const rows = await sql<{ display_name: string; buyer: boolean; freelancer: boolean }>`
    select display_name, buyer, freelancer from profiles where user_id = ${userId}
  `;
  const r = rows[0];
  return r ? { name: r.display_name, buyer: r.buyer, freelancer: r.freelancer } : null;
}

async function displayName(userId: string): Promise<string> {
  const p = await profileOf(userId);
  if (p) return p.name;
  const sql = await getSql();
  const rows = await sql<{ name: string }>`select name from "user" where id = ${userId}`;
  return rows[0]?.name || "Member";
}

function rowToGig(row: GigRow): Gig {
  const data = JSON.parse(row.data) as Gig;
  return { ...data, id: row.id, sellerId: accountKey(row.seller_id), postedBy: row.seller_id };
}

function rowToJob(row: JobRow): Job {
  const data = JSON.parse(row.data) as Job;
  return { ...data, id: row.id, postedBy: row.client_id };
}

function visibleTo(id: string, ownerId: string, viewer: string | null, operator: boolean, ops: Ops): boolean {
  if (operator || ownerId === viewer) return true;
  if (ops.hiddenListings.includes(id)) return false;
  if (ops.userStatus[accountKey(ownerId)] === "Suspended") return false;
  return true;
}

// ── Gigs ──────────────────────────────────────────────────────────────────

async function gigById(id: string): Promise<GigRow | null> {
  const sql = await getSql();
  const rows = await sql<GigRow>`select id, seller_id, data from gigs where id = ${id}`;
  return rows[0] ?? null;
}

export async function publishGig(userId: string, input: Gig): Promise<Gig> {
  await assertActive(userId);
  const { ops } = await loadSite();
  if (!ops.permissions.freelancersOfferGigs) throw new Error("This marketplace is not accepting new gigs right now.");
  const profile = await profileOf(userId);
  if (!profile?.freelancer) throw new Error("Choose freelancer on your account page to publish gigs.");
  const title = clean(input.title, 140);
  const about = clean(input.about, 4000);
  if (title.length < 8) throw new Error("Give the gig a specific title.");
  if (about.length < 24) throw new Error("Say what is included and what you will not do.");
  if (!CATEGORIES.includes(input.category)) throw new Error("Pick a category.");
  const names = ["Basic", "Standard", "Premium"] as const;
  if (!Array.isArray(input.packages) || input.packages.length !== 3) throw new Error("A gig needs three packages.");
  const packages = names.map((name, i) => {
    const pkg = input.packages[i];
    const price = Math.round(Number(pkg?.price));
    const days = Math.round(Number(pkg?.days));
    if (!Number.isFinite(price) || price < 1 || price > 100000) throw new Error("Package prices must be between $1 and $100,000.");
    if (!Number.isFinite(days) || days < 1 || days > 365) throw new Error("Delivery days must be between 1 and 365.");
    return {
      name,
      price,
      days,
      revisions: clean(pkg?.revisions, 20) || "1",
      includes: (Array.isArray(pkg?.includes) ? pkg.includes : []).map((x) => clean(x, 120)).filter(Boolean).slice(0, 8),
    };
  }) as Gig["packages"];
  const id = `gig-${randomUUID().slice(0, 12)}`;
  const gig: Gig = {
    id,
    sellerId: accountKey(userId),
    title,
    category: input.category,
    blurb: about.slice(0, 140),
    about,
    tags: (Array.isArray(input.tags) ? input.tags : []).map((t) => clean(t, 30)).filter(Boolean).slice(0, 8),
    rating: 0,
    reviews: 0,
    orders: 0,
    packages,
    postedBy: userId,
  };
  const sql = await getSql();
  await sql`insert into gigs (id, seller_id, data) values (${id}, ${userId}, ${JSON.stringify(gig)})`;
  if (!ops.config.autoApproveListings) {
    const { hideListingPendingReview } = await import("./site.server");
    await hideListingPendingReview(id);
  }
  return gig;
}

// ── Jobs and proposals ───────────────────────────────────────────────────

export async function postJob(userId: string, input: Job): Promise<Job> {
  await assertActive(userId);
  const { ops } = await loadSite();
  if (!ops.permissions.buyersPostJobs) throw new Error("This marketplace is not accepting new briefs right now.");
  const profile = await profileOf(userId);
  if (!profile?.buyer) throw new Error("Choose buyer on your account page to post briefs.");
  const title = clean(input.title, 140);
  const description = clean(input.description, 4000);
  if (title.length < 8 || description.length < 24) throw new Error("Give the brief a clear title and description.");
  if (!CATEGORIES.includes(input.category)) throw new Error("Pick a category.");
  const id = `job-${randomUUID().slice(0, 12)}`;
  const job: Job = {
    id,
    title,
    client: profile.name,
    category: input.category,
    kind: input.kind === "Hourly" ? "Hourly" : "Fixed",
    budgetLabel: clean(input.budgetLabel, 40),
    budgetSort: Number.isFinite(Number(input.budgetSort)) ? Number(input.budgetSort) : 0,
    posted: new Date().toISOString().slice(0, 10),
    proposals: 0,
    description,
    skills: (Array.isArray(input.skills) ? input.skills : []).map((x) => clean(x, 30)).filter(Boolean).slice(0, 12),
    experience: ["Entry", "Intermediate", "Expert"].includes(input.experience) ? input.experience : "Intermediate",
    duration: clean(input.duration, 40),
    // Not verified by the site: no payment method is attached to a brief.
    paymentVerified: false,
    milestones: Boolean(input.milestones),
    postedBy: userId,
  };
  const sql = await getSql();
  await sql`insert into jobs (id, client_id, data) values (${id}, ${userId}, ${JSON.stringify(job)})`;
  if (!ops.config.autoApproveListings) {
    const { hideListingPendingReview } = await import("./site.server");
    await hideListingPendingReview(id);
  }
  return job;
}

export async function sendProposal(
  userId: string,
  input: { jobId: string; bid: string; days: number; letter: string },
): Promise<void> {
  await assertActive(userId);
  const sql = await getSql();
  const jobs = await sql<JobRow>`select id, client_id, data from jobs where id = ${input.jobId}`;
  const job = jobs[0];
  if (!job) {
    if (JOBS.some((j) => j.id === input.jobId)) throw new Error("This is a sample brief. Proposals can be sent on briefs posted by members.");
    throw new Error("That brief is gone.");
  }
  if (job.client_id === userId) throw new Error("You cannot send a proposal on your own brief.");
  const profile = await profileOf(userId);
  if (!profile?.freelancer) throw new Error("Choose freelancer on your account page to send proposals.");
  const letter = clean(input.letter, 4000);
  const days = Math.round(Number(input.days));
  if (letter.length < 20) throw new Error("Write a few sentences about how you would do the work.");
  if (!Number.isFinite(days) || days < 1 || days > 365) throw new Error("Days must be between 1 and 365.");
  const inserted = await sql<{ id: string }>`
    insert into proposals (id, job_id, freelancer_id, bid, days, letter)
    values (${`prop-${randomUUID().slice(0, 12)}`}, ${job.id}, ${userId}, ${clean(input.bid, 40)}, ${days}, ${letter})
    on conflict (job_id, freelancer_id) do nothing
    returning id
  `;
  if (!inserted.length) throw new Error("You already sent a proposal on this brief.");
  const title = (JSON.parse(job.data) as Job).title;
  await notify({
    userId: job.client_id,
    kind: "request",
    emailKind: "proposal",
    title: "New proposal on your brief",
    body: `${profile.name} sent a proposal on "${title}".`,
    href: `/jobs/${job.id}`,
  });
}

export async function setProposalStatus(userId: string, proposalId: string, status: Proposal["status"]): Promise<void> {
  if (!["Shortlisted", "Declined", "Sent"].includes(status)) throw new Error("Unknown status.");
  const sql = await getSql();
  const rows = await sql<{ freelancer_id: string; job_id: string; data: string }>`
    update proposals p set status = ${status}
    from jobs j where p.id = ${proposalId} and j.id = p.job_id and j.client_id = ${userId}
    returning p.freelancer_id, p.job_id, j.data
  `;
  if (!rows.length) throw new Error("Unknown proposal.");
  const title = (JSON.parse(rows[0].data) as Job).title;
  await notify({
    userId: rows[0].freelancer_id,
    kind: "request",
    emailKind: "proposal_status",
    title: `Proposal ${status.toLowerCase()}`,
    body: `Your proposal on "${title}" was marked ${status.toLowerCase()}.`,
    href: `/jobs/${rows[0].job_id}`,
  });
}

// ── Orders ───────────────────────────────────────────────────────────────

function orderToClient(row: OrderRow, viewer: string, payment: { status: string; payout_state: string } | null): Order {
  const side = row.seller_id === viewer && row.buyer_id !== viewer ? "selling" : "buying";
  let files: OrderFile[] = [];
  try {
    files = JSON.parse(row.files) as OrderFile[];
  } catch {
    files = [];
  }
  return {
    id: row.id,
    side,
    gigId: row.gig_id,
    title: row.title,
    withName: side === "buying" ? row.seller_name : row.buyer_name,
    buyerName: row.buyer_name,
    packageName: row.package_name,
    price: row.price_cents / 100,
    fee: row.fee_cents / 100,
    status: row.status as OrderStatus,
    note: row.note,
    due: `${row.days} days from ${row.created_at.slice(0, 10)}`,
    files,
    demo: row.demo,
    createdAt: row.created_at,
    payment: payment ? { status: payment.status, payoutState: payment.payout_state } : null,
  };
}

async function partyOrder(userId: string, orderId: string, allowOperator = false): Promise<OrderRow> {
  const order = await getOrderRow(orderId);
  if (!order) throw new Error("Unknown order.");
  if (order.buyer_id === userId || order.seller_id === userId) return order;
  if (allowOperator) {
    const { operatorId } = await loadSite();
    if (operatorId === userId) return order;
  }
  throw new Error("Unknown order.");
}

export async function createOrder(
  userId: string,
  input: { gigId: string; packageName: string; note: string },
): Promise<{ id: string }> {
  await assertActive(userId);
  const buyer = await profileOf(userId);
  if (!buyer?.buyer) throw new Error("Choose buyer on your account page to order.");
  const note = clean(input.note, 4000);
  if (note.length < 12) throw new Error("Add a short requirement — at least a sentence about what done looks like.");
  const { ops, operatorId } = await loadSite();
  let gig: Gig | undefined;
  let sellerId: string | null = null;
  let sellerName = "";
  const row = await gigById(input.gigId);
  if (row) {
    gig = rowToGig(row);
    sellerId = row.seller_id;
    if (sellerId === userId) throw new Error("You cannot order your own gig.");
    if (!visibleTo(row.id, row.seller_id, userId, operatorId === userId, ops)) throw new Error("That gig is not available.");
    sellerName = await displayName(sellerId);
  } else {
    gig = GIGS.find((g) => g.id === input.gigId);
    if (!gig || ops.hiddenListings.includes(gig.id)) throw new Error("That gig is not available.");
    const { getSeller } = await import("@/data/catalog");
    sellerName = getSeller(gig.sellerId).name;
  }
  const tier = gig.packages.find((p) => p.name === input.packageName);
  if (!tier) throw new Error("Pick a package.");
  const amounts = priceOrder(tier.price, ops.buyerFeePct, ops.commissionPct);
  if (!amounts) throw new Error("This package has no valid price.");
  const id = `ord-${randomUUID()}`;
  const sql = await getSql();
  await sql`
    insert into orders (id, buyer_id, seller_id, gig_id, demo, title, seller_name, buyer_name, package_name,
      price_cents, fee_cents, commission_cents, days, note)
    values (${id}, ${userId}, ${sellerId}, ${gig.id}, ${sellerId === null}, ${gig.title}, ${sellerName}, ${buyer.name},
      ${tier.name}, ${amounts.priceCents}, ${amounts.feeCents}, ${amounts.commissionCents}, ${tier.days}, ${note})
  `;
  await sql`insert into order_messages (id, order_id, sender_id, body) values (${`msg-${randomUUID()}`}, ${id}, ${userId}, ${`Requirement: ${note}`})`;
  await notify({
    userId,
    kind: "order",
    emailKind: "order_placed",
    title: "Order placed",
    body: sellerId
      ? `You ordered "${gig.title}" (${tier.name}) from ${sellerName}. Pay by card from the order page to start; the money is held until you approve the delivery.`
      : `You placed a sample order on "${gig.title}". Sample listings are demonstrations: no freelancer receives it and it cannot be paid.`,
    href: `/orders/${id}`,
  });
  if (sellerId) {
    await notify({
      userId: sellerId,
      kind: "order",
      emailKind: "order_placed",
      title: "New order",
      body: `${buyer.name} ordered "${gig.title}" (${tier.name}). Wait for the payment to show as held before you start.`,
      href: `/orders/${id}`,
    });
  }
  return { id };
}

const TRANSITIONS: Record<string, { by: "buyer" | "seller"; from: OrderStatus[] }> = {
  Delivered: { by: "seller", from: ["Active", "Revision"] },
  Revision: { by: "buyer", from: ["Delivered"] },
  Completed: { by: "buyer", from: ["Delivered", "Revision"] },
};

export async function setOrderStatus(userId: string, orderId: string, status: OrderStatus): Promise<void> {
  const order = await partyOrder(userId, orderId);
  const rule = TRANSITIONS[status];
  if (!rule) throw new Error("Unknown status.");
  const role = order.buyer_id === userId ? "buyer" : "seller";
  if (rule.by !== role) throw new Error(`Only the ${rule.by} can do that.`);
  if (!rule.from.includes(order.status as OrderStatus)) throw new Error(`The order is ${order.status.toLowerCase()}.`);
  const sql = await getSql();
  const changed = await sql<{ id: string }>`
    update orders set status = ${status}, updated_at = now() where id = ${orderId} and status = ${order.status} returning id
  `;
  if (!changed.length) throw new Error("The order changed meanwhile. Reload and try again.");
  const other = role === "buyer" ? order.seller_id : order.buyer_id;
  const who = role === "buyer" ? order.buyer_name : order.seller_name;
  const text: Record<string, [string, string, string]> = {
    Delivered: ["Delivery ready", `${who} delivered "${order.title}". Review it and approve, or request a revision.`, "delivered"],
    Revision: ["Revision requested", `${who} asked for a revision on "${order.title}".`, "revision"],
    Completed: ["Order approved", `${who} approved the delivery of "${order.title}".`, "completed"],
  };
  const [title, body, kind] = text[status];
  await notify({ userId: other, kind: "order", emailKind: kind, title, body, href: `/orders/${orderId}` });
  if (status === "Completed") await releasePayout(orderId);
}

/** Cancel an order. Card payments are refunded through Stripe first; if that fails nothing changes. */
export async function cancelOrder(userId: string, orderId: string, reason: string): Promise<"refunded" | "cancelled"> {
  const order = await partyOrder(userId, orderId, true);
  const { operatorId } = await loadSite();
  const isOp = operatorId === userId;
  const isSeller = order.seller_id === userId;
  const isBuyer = order.buyer_id === userId;
  if (order.status === "Cancelled") throw new Error("The order is already cancelled.");
  const payment = await paymentForOrder(orderId);
  if (!isOp) {
    if (isBuyer && !isSeller && order.status !== "Active") {
      throw new Error("After a delivery, open a dispute instead; the operator can refund.");
    }
    if (payment?.payout_state === "released") throw new Error("The freelancer was already paid. Ask the site operator.");
    if (!isBuyer && !isSeller) throw new Error("Unknown order.");
  }
  if (order.status === "Completed" && !isOp) throw new Error("Completed orders can only be refunded by the site operator.");
  const result = await refundCardPayment(orderId); // throws if Stripe refuses
  const sql = await getSql();
  const changed = await sql<{ id: string }>`update orders set status = 'Cancelled', updated_at = now() where id = ${orderId} and status <> 'Cancelled' returning id`;
  const refunded = result === "refunded";
  const body = refunded
    ? `"${order.title}" was cancelled and the card payment was refunded to the buyer. ${clean(reason, 300)}`
    : `"${order.title}" was cancelled. No card payment was taken through the site. ${clean(reason, 300)}`;
  if (changed.length) {
    for (const uid of [order.buyer_id, order.seller_id]) {
      await notify({ userId: uid, kind: "order", emailKind: refunded ? "refund" : "cancelled", title: refunded ? "Order refunded" : "Order cancelled", body, href: `/orders/${orderId}` });
    }
  }
  return refunded ? "refunded" : "cancelled";
}

export async function updateOrderFiles(
  userId: string,
  orderId: string,
  change: { add?: OrderFile; removeId?: string },
): Promise<void> {
  const order = await partyOrder(userId, orderId);
  let files: OrderFile[] = [];
  try {
    files = JSON.parse(order.files) as OrderFile[];
  } catch {
    files = [];
  }
  if (change.add) {
    const f = change.add;
    files = [
      { id: `file-${randomUUID().slice(0, 12)}`, name: clean(f.name, 200), size: Math.max(0, Math.round(Number(f.size) || 0)), note: clean(f.note, 200), at: new Date().toISOString().slice(0, 10) },
      ...files,
    ].slice(0, 50);
  }
  if (change.removeId) files = files.filter((f) => f.id !== change.removeId);
  const sql = await getSql();
  await sql`update orders set files = ${JSON.stringify(files)}, updated_at = now() where id = ${orderId}`;
  if (change.add) {
    const other = order.buyer_id === userId ? order.seller_id : order.buyer_id;
    await notify({ userId: other, kind: "order", emailKind: "file", title: "File shared on an order", body: `A file was attached to "${order.title}": ${clean(change.add.name, 200)}.`, href: `/orders/${orderId}` });
  }
}

export async function listOrderMessages(userId: string, orderId: string): Promise<OrderMessage[]> {
  const order = await partyOrder(userId, orderId, true);
  const sql = await getSql();
  const rows = await sql<{ id: string; sender_id: string | null; body: string; created_at: string }>`
    select id, sender_id, body, created_at::text as created_at from order_messages where order_id = ${orderId} order by order_messages.created_at asc limit 500
  `;
  return rows.map((r) => ({
    id: r.id,
    from: r.sender_id === userId ? "me" : "them",
    name: r.sender_id === order.buyer_id ? order.buyer_name : r.sender_id === order.seller_id ? order.seller_name : "Operator",
    text: r.body,
    at: r.created_at.slice(0, 16),
  }));
}

export async function postOrderMessage(userId: string, orderId: string, text: string): Promise<void> {
  const order = await partyOrder(userId, orderId, true);
  const body = clean(text, 4000);
  if (!body) throw new Error("Write a message.");
  const sql = await getSql();
  await sql`insert into order_messages (id, order_id, sender_id, body) values (${`msg-${randomUUID()}`}, ${orderId}, ${userId}, ${body})`;
  const from = order.buyer_id === userId ? order.buyer_name : order.seller_id === userId ? order.seller_name : "The site operator";
  for (const uid of [order.buyer_id, order.seller_id]) {
    if (uid && uid !== userId) {
      await notify({ userId: uid, kind: "message", emailKind: "message", title: `Message from ${from}`, body: `On "${order.title}": ${body.slice(0, 300)}`, href: `/orders/${orderId}` });
    }
  }
}

// ── Disputes and reviews ─────────────────────────────────────────────────

export async function openDispute(userId: string, input: { orderId: string; reason: string; detail: string }): Promise<void> {
  const order = await partyOrder(userId, input.orderId);
  if (order.status === "Cancelled") throw new Error("The order is cancelled.");
  const detail = clean(input.detail, 4000);
  if (detail.length < 12) throw new Error("Describe what went wrong.");
  const sql = await getSql();
  await sql`
    insert into disputes (id, order_id, opened_by, reason, detail)
    values (${`dsp-${randomUUID().slice(0, 12)}`}, ${order.id}, ${userId}, ${clean(input.reason, 120) || "Other"}, ${detail})
    on conflict (order_id) do update set reason = excluded.reason, detail = excluded.detail, status = 'Open', resolution = '', updated_at = now()
  `;
  await blockPayout(order.id, "Payout blocked: open dispute");
  const { operatorId } = await loadSite();
  for (const uid of new Set([order.buyer_id, order.seller_id, operatorId])) {
    await notify({ userId: uid, kind: "dispute", emailKind: "dispute", title: "Dispute opened", body: `A dispute was opened on "${order.title}": ${clean(input.reason, 120)}. Any payout is on hold until the operator settles it.`, href: "/disputes" });
  }
}

export async function setDispute(
  userId: string,
  disputeId: string,
  patch: { status: Dispute["status"]; resolution?: string },
): Promise<void> {
  await requireOperator(userId);
  const sql = await getSql();
  const rows = await sql<{ order_id: string }>`select order_id from disputes where id = ${disputeId}`;
  if (!rows[0]) throw new Error("Unknown dispute.");
  const orderId = rows[0].order_id;
  if (!["Open", "In review", "Resolved", "Refunded"].includes(patch.status)) throw new Error("Unknown status.");
  if (patch.status === "Refunded") {
    // Refund through Stripe first; if Stripe refuses, the dispute stays as it is.
    await cancelOrder(userId, orderId, "Refunded after a dispute.");
  }
  await sql`
    update disputes set status = ${patch.status}, resolution = ${clean(patch.resolution, 1000)}, updated_at = now() where id = ${disputeId}
  `;
  if (patch.status === "Resolved") await unblockPayout(orderId);
  if (patch.status === "Open" || patch.status === "In review") await blockPayout(orderId, "Payout blocked: open dispute");
  const order = await getOrderRow(orderId);
  if (order) {
    for (const uid of [order.buyer_id, order.seller_id]) {
      await notify({ userId: uid, kind: "dispute", emailKind: "dispute_update", title: `Dispute ${patch.status.toLowerCase()}`, body: `The dispute on "${order.title}" is now ${patch.status.toLowerCase()}. ${clean(patch.resolution, 300)}`, href: "/disputes" });
    }
  }
}

export async function addReview(userId: string, input: { orderId: string; rating: number; text: string }): Promise<void> {
  const order = await partyOrder(userId, input.orderId);
  if (order.buyer_id !== userId) throw new Error("Only the buyer can review.");
  if (order.status !== "Completed") throw new Error("Review after you approve the delivery.");
  const { ops } = await loadSite();
  if (!ops.permissions.reviews) throw new Error("Reviews are turned off.");
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating))));
  const sql = await getSql();
  await sql`
    insert into reviews (id, order_id, gig_id, author_id, author_name, rating, body, package_name)
    values (${`rev-${randomUUID().slice(0, 12)}`}, ${order.id}, ${order.gig_id}, ${userId}, ${order.buyer_name}, ${rating}, ${clean(input.text, 2000)}, ${order.package_name})
    on conflict (order_id) do nothing
  `;
}

// ── Moderation ──────────────────────────────────────────────────────────

export async function setListingHidden(userId: string, id: string, hidden: boolean, actor: string): Promise<void> {
  const ops = await requireOperator(userId);
  const next = hidden ? [...new Set([...ops.hiddenListings, id])] : ops.hiddenListings.filter((x) => x !== id);
  const { saveOps } = await import("./site.server");
  await saveOps(userId, actor, { hiddenListings: next }, hidden ? `Hid listing ${id}` : `Restored listing ${id}`);
}

export async function setStanding(userId: string, key: string, standing: UserStanding, actor: string): Promise<void> {
  const ops = await requireOperator(userId);
  if (!["Active", "Warned", "Suspended"].includes(standing)) throw new Error("Unknown standing.");
  const { saveOps } = await import("./site.server");
  await saveOps(userId, actor, { userStatus: { ...ops.userStatus, [key]: standing } }, `Set ${key} to ${standing}`);
}

// ── Snapshot for the browser ─────────────────────────────────────────────

export type MarketSnapshot = {
  me: string | null;
  isOperator: boolean;
  hasOperator: boolean;
  ops: Ops;
  gigs: Gig[];
  jobs: Job[];
  sellers: Seller[];
  orders: Order[];
  proposals: Proposal[];
  received: ReceivedProposal[];
  disputes: (Dispute & { mine: boolean })[];
  reviews: WrittenReview[];
  notices: Notice[];
  users: { key: string; name: string; email: string; joined: string }[];
  /** Site-wide counts, operator only. */
  siteStats: {
    orders: number;
    paidOrders: number;
    held: number;
    released: number;
    refunded: number;
    blocked: number;
    proposals: number;
    disputes: number;
    grossCents: number;
    feeCents: number;
    commissionCents: number;
  } | null;
};

export async function marketSnapshot(viewer: string | null): Promise<MarketSnapshot> {
  const sql = await getSql();
  const { ops, operatorId } = await loadSite();
  const operator = Boolean(viewer && operatorId === viewer);

  const gigRows = await sql<GigRow>`select id, seller_id, data from gigs order by created_at desc limit 2000`;
  const gigs = gigRows.filter((r) => visibleTo(r.id, r.seller_id, viewer, operator, ops)).map(rowToGig);
  const jobRows = await sql<JobRow>`select id, client_id, data from jobs order by created_at desc limit 2000`;
  const counts = await sql<{ job_id: string; n: number }>`select job_id, count(*)::int as n from proposals group by job_id`;
  const countMap = new Map(counts.map((c) => [c.job_id, c.n]));
  const jobs = jobRows
    .filter((r) => visibleTo(r.id, r.client_id, viewer, operator, ops))
    .map((r) => ({ ...rowToJob(r), proposals: countMap.get(r.id) ?? 0 }));

  const reviewRows = await sql<{ id: string; gig_id: string; order_id: string; author_name: string; rating: number; body: string; package_name: string; created_at: string }>`
    select id, gig_id, order_id, author_name, rating, body, package_name, created_at::text as created_at from reviews order by reviews.created_at desc limit 2000
  `;
  const reviews: WrittenReview[] = reviewRows.map((r) => ({
    id: r.id,
    gigId: r.gig_id,
    orderId: r.order_id,
    author: r.author_name,
    rating: r.rating,
    text: r.body,
    packageName: r.package_name,
    when: r.created_at.slice(0, 10),
  }));

  // Seller profiles for real accounts with gigs: name and real review figures only.
  const sellerIds = [...new Set(gigRows.map((r) => r.seller_id))];
  const sellers: Seller[] = [];
  for (const id of sellerIds) {
    const p = await profileOf(id);
    const theirGigs = new Set(gigRows.filter((r) => r.seller_id === id).map((r) => r.id));
    const theirReviews = reviews.filter((r) => theirGigs.has(r.gigId));
    const avg = theirReviews.length ? theirReviews.reduce((a, r) => a + r.rating, 0) / theirReviews.length : 0;
    const joined = await sql<{ y: string }>`select to_char("createdAt", 'YYYY') as y from "user" where id = ${id}`;
    sellers.push({
      id: accountKey(id),
      name: p?.name ?? "Member",
      title: "Freelancer",
      location: "",
      level: "New",
      rating: Math.round(avg * 10) / 10,
      reviews: theirReviews.length,
      hourly: 0,
      success: 0,
      languages: [],
      skills: [],
      bio: "",
      available: ops.userStatus[accountKey(id)] !== "Suspended",
      since: joined[0]?.y ?? "",
      response: "",
    });
  }

  const snap: MarketSnapshot = {
    me: viewer,
    isOperator: operator,
    hasOperator: Boolean(operatorId),
    ops: { ...ops, operator },
    gigs,
    jobs,
    sellers,
    orders: [],
    proposals: [],
    received: [],
    disputes: [],
    reviews,
    notices: [],
    users: [],
    siteStats: null,
  };
  if (!viewer) return snap;

  const orderRows = await sql<OrderRow>`
    select *, created_at::text as created_at from orders where buyer_id = ${viewer} or seller_id = ${viewer} order by orders.created_at desc limit 500
  `;
  const pays = await sql<{ order_id: string; status: string; payout_state: string }>`
    select order_id, status, payout_state from payments where order_id = any(${orderRows.map((o) => o.id)}::text[])
  `;
  const payMap = new Map(pays.map((p) => [p.order_id, p]));
  snap.orders = orderRows.map((o) => orderToClient(o, viewer, payMap.get(o.id) ?? null));

  const mine = await sql<{ id: string; job_id: string; bid: string; days: number; letter: string; status: string; data: string }>`
    select p.id, p.job_id, p.bid, p.days, p.letter, p.status, j.data from proposals p join jobs j on j.id = p.job_id
    where p.freelancer_id = ${viewer} order by p.created_at desc
  `;
  snap.proposals = mine.map((p) => ({ id: p.id, jobId: p.job_id, jobTitle: (JSON.parse(p.data) as Job).title, bid: p.bid, days: p.days, letter: p.letter, status: p.status as Proposal["status"] }));
  const received = await sql<{ id: string; job_id: string; bid: string; days: number; letter: string; status: string; data: string; freelancer_id: string }>`
    select p.id, p.job_id, p.bid, p.days, p.letter, p.status, j.data, p.freelancer_id from proposals p join jobs j on j.id = p.job_id
    where j.client_id = ${viewer} order by p.created_at desc
  `;
  for (const p of received) {
    snap.received.push({
      id: p.id,
      jobId: p.job_id,
      jobTitle: (JSON.parse(p.data) as Job).title,
      bid: p.bid,
      days: p.days,
      letter: p.letter,
      status: p.status as Proposal["status"],
      freelancerId: accountKey(p.freelancer_id),
      freelancerName: await displayName(p.freelancer_id),
    });
  }

  const disputeRows = operator
    ? await sql<{ id: string; order_id: string; title: string; reason: string; detail: string; status: string; resolution: string; buyer_id: string; seller_id: string | null }>`
        select d.id, d.order_id, o.title, d.reason, d.detail, d.status, d.resolution, o.buyer_id, o.seller_id from disputes d join orders o on o.id = d.order_id order by d.created_at desc`
    : await sql<{ id: string; order_id: string; title: string; reason: string; detail: string; status: string; resolution: string; buyer_id: string; seller_id: string | null }>`
        select d.id, d.order_id, o.title, d.reason, d.detail, d.status, d.resolution, o.buyer_id, o.seller_id from disputes d join orders o on o.id = d.order_id
        where o.buyer_id = ${viewer} or o.seller_id = ${viewer} order by d.created_at desc`;
  snap.disputes = disputeRows.map((d) => ({
    id: d.id,
    orderId: d.order_id,
    orderTitle: d.title,
    reason: d.reason,
    detail: d.detail,
    status: d.status as Dispute["status"],
    resolution: d.resolution,
    mine: d.buyer_id === viewer || d.seller_id === viewer,
  }));

  const noticeRows = await sql<{ id: string; kind: string; title: string; body: string; href: string; read: boolean; created_at: string }>`
    select id, kind, title, body, href, read, created_at::text as created_at from notices where user_id = ${viewer} order by notices.created_at desc limit 60
  `;
  snap.notices = noticeRows.map((n) => ({ id: n.id, kind: n.kind as Notice["kind"], title: n.title, body: n.body, href: n.href, read: n.read, at: n.created_at.slice(0, 16) }));

  if (operator) {
    const users = await sql<{ id: string; email: string; name: string; joined: string }>`
      select u.id, u.email, coalesce(p.display_name, u.name) as name, u."createdAt"::text as joined
      from "user" u left join profiles p on p.user_id = u.id order by u."createdAt" asc limit 1000
    `;
    snap.users = users.map((u) => ({ key: accountKey(u.id), name: u.name, email: u.email, joined: u.joined.slice(0, 10) }));
    const [o] = await sql<{ n: number }>`select count(*)::int as n from orders`;
    const states = await sql<{ status: string; payout_state: string; n: number }>`
      select status, payout_state, count(*)::int as n from payments group by status, payout_state
    `;
    const sum = (f: (r: { status: string; payout_state: string }) => boolean) =>
      states.filter(f).reduce((a, r) => a + r.n, 0);
    const [money] = await sql<{ gross: number; fee: number; commission: number }>`
      select coalesce(sum(o.price_cents), 0)::int as gross, coalesce(sum(o.fee_cents), 0)::int as fee,
             coalesce(sum(o.commission_cents), 0)::int as commission
      from orders o join payments p on p.order_id = o.id where p.status = 'paid'
    `;
    const [pc] = await sql<{ n: number }>`select count(*)::int as n from proposals`;
    const [dc] = await sql<{ n: number }>`select count(*)::int as n from disputes`;
    snap.siteStats = {
      proposals: pc?.n ?? 0,
      disputes: dc?.n ?? 0,
      grossCents: money?.gross ?? 0,
      feeCents: money?.fee ?? 0,
      commissionCents: money?.commission ?? 0,
      orders: o?.n ?? 0,
      paidOrders: sum((r) => r.status === "paid" || r.status === "refunded"),
      held: sum((r) => r.status === "paid" && r.payout_state === "held"),
      released: sum((r) => r.payout_state === "released"),
      refunded: sum((r) => r.status === "refunded" || r.payout_state === "refunded" || r.payout_state === "reversed"),
      blocked: sum((r) => r.payout_state === "blocked"),
    };
  }
  return snap;
}

export async function markNotices(userId: string, id: string | null): Promise<void> {
  const sql = await getSql();
  if (id) await sql`update notices set read = true where user_id = ${userId} and id = ${id}`;
  else await sql`update notices set read = true where user_id = ${userId}`;
}
