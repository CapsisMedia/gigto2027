import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { Gig, Job } from "@/data/catalog";
import type { Dispute, Ops, OrderFile, UserStanding } from "@/lib/ops";
import type { OrderStatus, Proposal } from "@/lib/market-store";

const str = (v: unknown, name: string) => {
  if (typeof v !== "string" || v.length > 10000) throw new Error(`Invalid ${name}.`);
  return v;
};

/** Public listings for everyone; personal data (orders, notices…) when signed in. */
export const getMarket = createServerFn({ method: "GET" }).handler(async () => {
  const { getSessionUser } = await import("@/lib/auth/verify.server");
  const { marketSnapshot } = await import("./market.server");
  let viewer: string | null = null;
  try {
    viewer = (await getSessionUser())?.id ?? null;
  } catch {
    viewer = null;
  }
  return marketSnapshot(viewer);
});

async function actorName(userId: string): Promise<string> {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ name: string }>`select coalesce(p.display_name, u.name) as name from "user" u left join profiles p on p.user_id = u.id where u.id = ${userId}`;
  return rows[0]?.name ?? "Operator";
}

export const publishGigFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { gig: Gig }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).publishGig(context.userId, data.gig));

export const postJobFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { job: Job }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).postJob(context.userId, data.job));

export const sendProposalFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { jobId: string; bid: string; days: number; letter: string }) => ({ ...input, jobId: str(input.jobId, "brief") }))
  .handler(async ({ context, data }) => (await import("./market.server")).sendProposal(context.userId, data));

export const setProposalStatusFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: Proposal["status"] }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).setProposalStatus(context.userId, str(data.id, "proposal"), data.status));

export const createOrderFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { gigId: string; packageName: string; note: string }) => ({
    gigId: str(input.gigId, "gig"),
    packageName: str(input.packageName, "package"),
    note: str(input.note, "note"),
  }))
  .handler(async ({ context, data }) => (await import("./market.server")).createOrder(context.userId, data));

export const setOrderStatusFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string; status: OrderStatus }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).setOrderStatus(context.userId, str(data.orderId, "order"), data.status));

export const cancelOrderFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string; reason?: string }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).cancelOrder(context.userId, str(data.orderId, "order"), data.reason ?? ""));

export const updateOrderFilesFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string; add?: OrderFile; removeId?: string }) => input)
  .handler(async ({ context, data }) =>
    (await import("./market.server")).updateOrderFiles(context.userId, str(data.orderId, "order"), { add: data.add, removeId: data.removeId }),
  );

export const getOrderMessagesFn = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).listOrderMessages(context.userId, str(data.orderId, "order")));

export const postOrderMessageFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string; text: string }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).postOrderMessage(context.userId, str(data.orderId, "order"), str(data.text, "message")));

export const openDisputeFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string; reason: string; detail: string }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).openDispute(context.userId, data));

export const setDisputeFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: Dispute["status"]; resolution?: string }) => input)
  .handler(async ({ context, data }) =>
    (await import("./market.server")).setDispute(context.userId, str(data.id, "dispute"), { status: data.status, resolution: data.resolution }),
  );

export const addReviewFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { orderId: string; rating: number; text: string }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).addReview(context.userId, data));

export const markNoticesFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string | null }) => input)
  .handler(async ({ context, data }) => (await import("./market.server")).markNotices(context.userId, data.id));

export const claimOperatorFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getSessionUser } = await import("@/lib/auth/verify.server");
    const user = await getSessionUser();
    const { claimOperator } = await import("./site.server");
    await claimOperator(context.userId, user?.email ?? null);
  });

export const saveOpsFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { patch: Partial<Ops>; action?: string }) => input)
  .handler(async ({ context, data }) => {
    const { saveOps } = await import("./site.server");
    await saveOps(context.userId, await actorName(context.userId), data.patch, data.action);
  });

export const setListingHiddenFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; hidden: boolean }) => input)
  .handler(async ({ context, data }) =>
    (await import("./market.server")).setListingHidden(context.userId, str(data.id, "listing"), Boolean(data.hidden), await actorName(context.userId)),
  );

export const setStandingFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { key: string; standing: UserStanding }) => input)
  .handler(async ({ context, data }) =>
    (await import("./market.server")).setStanding(context.userId, str(data.key, "account"), data.standing, await actorName(context.userId)),
  );
