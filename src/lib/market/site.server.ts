/**
 * Site-wide settings (the admin desk) and the operator role.
 *
 * There is exactly one operator account per site. It is set by:
 *   - ADMIN_EMAIL: the account with that email can claim (or take over) the desk.
 *   - otherwise: the first account to claim it, and only while no operator exists.
 * Desk settings (fees, permissions, moderation, branding) are shared by every
 * account and only the operator can change them.
 */
import { getSql } from "@/lib/db";
import { blankOps, type Ops, type UserStanding } from "@/lib/ops";
import { clampPct, DEFAULT_COMMISSION_PCT, DEFAULT_FEE_PCT } from "@/lib/payments/stripe-core";

const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

export function mergeOps(raw: Partial<Ops> | null | undefined): Ops {
  const fresh = blankOps();
  const base = raw ?? {};
  return {
    ...fresh,
    ...base,
    operator: false,
    commissionPct: clampPct(base.commissionPct, DEFAULT_COMMISSION_PCT),
    buyerFeePct: clampPct(base.buyerFeePct, DEFAULT_FEE_PCT),
    payments: { ...fresh.payments, ...(base.payments ?? {}) },
    email: { ...fresh.email, ...(base.email ?? {}) },
    permissions: { ...fresh.permissions, ...(base.permissions ?? {}) },
    config: { ...fresh.config, ...(base.config ?? {}) },
    categories: base.categories?.length ? base.categories : fresh.categories,
    hiddenListings: Array.isArray(base.hiddenListings) ? base.hiddenListings.filter((x) => typeof x === "string") : [],
    userStatus: base.userStatus && typeof base.userStatus === "object" ? base.userStatus : {},
    activity: Array.isArray(base.activity) ? base.activity.slice(0, 80) : [],
  };
}

export async function loadSite(): Promise<{ ops: Ops; operatorId: string | null }> {
  const sql = await getSql();
  const rows = await sql<{ operator_user_id: string | null; data: string }>`
    select operator_user_id, data from site_settings where id = 1
  `;
  let parsed: Partial<Ops> | null = null;
  try {
    parsed = rows[0] ? (JSON.parse(rows[0].data) as Partial<Ops>) : null;
  } catch {
    parsed = null;
  }
  return { ops: mergeOps(parsed), operatorId: rows[0]?.operator_user_id ?? null };
}

async function writeOps(ops: Ops): Promise<void> {
  const sql = await getSql();
  const { operator: _drop, ...rest } = ops;
  void _drop;
  await sql`
    insert into site_settings (id, data, updated_at) values (1, ${JSON.stringify(rest)}, now())
    on conflict (id) do update set data = excluded.data, updated_at = now()
  `;
}

export async function isOperator(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const { operatorId } = await loadSite();
  return operatorId === userId;
}

export async function requireOperator(userId: string): Promise<Ops> {
  const { ops, operatorId } = await loadSite();
  if (operatorId !== userId) throw new Error("Only the site operator can do that.");
  return ops;
}

/** Account key used for moderation (same shape as seller ids on gigs). */
export const accountKey = (userId: string) => `u-${userId}`;

export async function standingOf(userId: string): Promise<UserStanding> {
  const { ops } = await loadSite();
  return ops.userStatus[accountKey(userId)] ?? "Active";
}

export async function assertActive(userId: string): Promise<void> {
  if ((await standingOf(userId)) === "Suspended") {
    throw new Error("This account is suspended. Contact the site operator.");
  }
}

function pushActivity(ops: Ops, actor: string, action: string): Ops {
  return {
    ...ops,
    activity: [{ id: `act-${Date.now()}`, at: new Date().toISOString().slice(0, 16).replace("T", " "), actor, action }, ...ops.activity].slice(0, 80),
  };
}

export async function claimOperator(userId: string, email: string | null): Promise<void> {
  const sql = await getSql();
  const adminEmail = env("ADMIN_EMAIL")?.toLowerCase();
  if (adminEmail) {
    if ((email ?? "").toLowerCase() !== adminEmail) {
      throw new Error("Only the administrator email set for this site can claim the desk.");
    }
    await sql`update site_settings set operator_user_id = ${userId}, updated_at = now() where id = 1`;
  } else {
    const rows = await sql<{ operator_user_id: string }>`
      update site_settings set operator_user_id = ${userId}, updated_at = now()
      where id = 1 and operator_user_id is null
      returning operator_user_id
    `;
    if (rows.length === 0) throw new Error("This site already has an operator.");
  }
  const { ops } = await loadSite();
  await writeOps(pushActivity(ops, email ?? "Operator", "Claimed the marketplace desk"));
}

/** Operator-only: change desk settings. Fields not in the patch stay as they are. */
export async function saveOps(userId: string, actorName: string, patch: Partial<Ops>, action?: string): Promise<Ops> {
  const current = await requireOperator(userId);
  const next = mergeOps({ ...current, ...patch, activity: current.activity });
  const withLog = action ? pushActivity(next, actorName, action.slice(0, 200)) : next;
  await writeOps(withLog);
  return withLog;
}

/** Hide a newly published listing until the operator approves it (when auto-approve is off). */
export async function hideListingPendingReview(id: string): Promise<void> {
  const { ops } = await loadSite();
  if (ops.config.autoApproveListings) return;
  if (ops.hiddenListings.includes(id)) return;
  await writeOps({ ...ops, hiddenListings: [...ops.hiddenListings, id] });
}
