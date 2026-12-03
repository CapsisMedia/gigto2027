/**
 * In-app notices plus transactional email. Every notice is stored for the
 * recipient; an email goes out too when SMTP is configured and the admin desk's
 * email setting for that kind is on. Email failures never break the request.
 */
import { randomUUID } from "node:crypto";
import { getSql } from "@/lib/db";
import type { NoticeKind } from "@/lib/ops";
import { sendMail } from "@/lib/email/mailer.server";
import { loadSite } from "./site.server";

const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

export function siteOrigin(): string {
  return (env("BETTER_AUTH_URL") ?? "http://localhost:8080").replace(/\/+$/, "");
}

export type NoticeInput = {
  userId: string | null | undefined;
  kind: NoticeKind;
  /** Short subject, also used as the in-app title. */
  title: string;
  body: string;
  href: string;
  /** Email kind for the log; defaults to `kind`. */
  emailKind?: string;
};

/** Pending email sends, so tests and shutdown can wait for them. */
const g = globalThis as typeof globalThis & { __gigtodoMailQueue__?: Set<Promise<unknown>> };
const queue = (g.__gigtodoMailQueue__ ??= new Set());

export async function flushEmail(): Promise<void> {
  await Promise.allSettled([...queue]);
}

export async function notify(n: NoticeInput): Promise<void> {
  if (!n.userId) return;
  const sql = await getSql();
  await sql`
    insert into notices (id, user_id, kind, title, body, href)
    values (${`nt-${randomUUID()}`}, ${n.userId}, ${n.kind}, ${n.title.slice(0, 200)}, ${n.body.slice(0, 1000)}, ${n.href})
  `;
  const job = deliver(n).catch((err) => {
    console.error("[email] send failed:", err instanceof Error ? err.message : err);
  });
  queue.add(job);
  void job.finally(() => queue.delete(job));
}

async function deliver(n: NoticeInput): Promise<void> {
  const sql = await getSql();
  const { ops } = await loadSite();
  const allowed =
    n.kind === "order" ? ops.email.orders : n.kind === "message" ? ops.email.messages : n.kind === "dispute" ? ops.email.disputes : ops.email.requests;
  const logId = `em-${randomUUID()}`;
  const subject = `${n.title} — ${ops.brandName}`.slice(0, 200);
  if (!allowed) {
    await sql`insert into email_log (id, to_user_id, kind, subject, status) values (${logId}, ${n.userId}, ${n.emailKind ?? n.kind}, ${subject}, 'off')`;
    return;
  }
  const rows = await sql<{ email: string; name: string }>`select email, name from "user" where id = ${n.userId}`;
  const to = rows[0]?.email;
  if (!to) return;
  const text = [
    `Hi ${rows[0].name || "there"},`,
    "",
    n.body,
    "",
    `Open it: ${siteOrigin()}${n.href}`,
    "",
    `— ${ops.email.fromName || ops.brandName}`,
    "You get this email because you have an account on this site.",
  ].join("\n");
  try {
    const result = await sendMail({ to, subject, text, fromName: ops.email.fromName || ops.brandName });
    await sql`insert into email_log (id, to_user_id, kind, subject, status) values (${logId}, ${n.userId}, ${n.emailKind ?? n.kind}, ${subject}, ${result})`;
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 300) : "send failed";
    await sql`insert into email_log (id, to_user_id, kind, subject, status, error) values (${logId}, ${n.userId}, ${n.emailKind ?? n.kind}, ${subject}, 'failed', ${message})`;
    throw err;
  }
}
