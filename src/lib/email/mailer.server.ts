/**
 * Outbound email over SMTP (nodemailer). Configured with SMTP_HOST, SMTP_PORT,
 * SMTP_USER, SMTP_PASS, SMTP_FROM (and optional SMTP_SECURE=true for port 465).
 * When SMTP_HOST or SMTP_FROM is unset, nothing is sent: in-app notices still
 * work and a single log line says email is not configured.
 */
import nodemailer, { type Transporter } from "nodemailer";

const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

export function emailConfigured(): boolean {
  return Boolean(env("SMTP_HOST") && env("SMTP_FROM"));
}

const g = globalThis as typeof globalThis & { __gigtodoMailer__?: Transporter; __gigtodoMailWarned__?: boolean };

function transporter(): Transporter | null {
  if (!emailConfigured()) {
    if (!g.__gigtodoMailWarned__) {
      g.__gigtodoMailWarned__ = true;
      console.log("[email] SMTP is not configured (SMTP_HOST / SMTP_FROM) — notices stay in the app only.");
    }
    return null;
  }
  if (!g.__gigtodoMailer__) {
    const port = Number(env("SMTP_PORT") ?? "587");
    const secure = env("SMTP_SECURE") ? env("SMTP_SECURE") === "true" : port === 465;
    const user = env("SMTP_USER");
    g.__gigtodoMailer__ = nodemailer.createTransport({
      host: env("SMTP_HOST"),
      port,
      secure,
      auth: user ? { user, pass: env("SMTP_PASS") ?? "" } : undefined,
    });
  }
  return g.__gigtodoMailer__;
}

export type Mail = { to: string; subject: string; text: string; fromName?: string };

/** Send one email. Returns "sent", "skipped" (SMTP unset) or throws on SMTP failure. */
export async function sendMail(mail: Mail): Promise<"sent" | "skipped"> {
  const t = transporter();
  if (!t) return "skipped";
  const from = env("SMTP_FROM")!;
  const fromHeader = mail.fromName && !from.includes("<") ? `"${mail.fromName.replace(/"/g, "")}" <${from}>` : from;
  await t.sendMail({ from: fromHeader, to: mail.to, subject: mail.subject, text: mail.text });
  return "sent";
}
