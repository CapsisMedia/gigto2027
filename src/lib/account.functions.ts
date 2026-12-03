import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import type { StudioData } from "@/lib/market-store";

export type AccountProfile = {
  displayName: string;
  buyer: boolean;
  freelancer: boolean;
};

/** Personal studio data only; shared marketplace data lives in its own tables. */
const emptyStudio = (): StudioData => ({
  role: "hiring",
  savedGigs: [],
  savedSellers: [],
  savedJobs: [],
  entries: [],
  threads: [],
  notices: [],
  requests: [],
});

export const getAccount = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{ display_name: string; buyer: boolean; freelancer: boolean }>`
      select display_name, buyer, freelancer from profiles where user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row) return null;
    return {
      displayName: row.display_name,
      buyer: row.buyer,
      freelancer: row.freelancer,
    } satisfies AccountProfile;
  });

export const saveAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: AccountProfile) => {
    const displayName = input.displayName.trim().slice(0, 80);
    const buyer = input.buyer === true;
    const freelancer = input.freelancer === true;
    if (displayName.length < 2) throw new Error("Enter the name clients and freelancers should see.");
    if (!buyer && !freelancer) throw new Error("Choose buyer, freelancer, or both.");
    return { displayName, buyer, freelancer };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      insert into profiles (user_id, display_name, buyer, freelancer)
      values (${context.userId}, ${data.displayName}, ${data.buyer}, ${data.freelancer})
      on conflict (user_id) do update set
        display_name = excluded.display_name,
        buyer = excluded.buyer,
        freelancer = excluded.freelancer,
        updated_at = now()
    `;
    return data;
  });

export const getStudio = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{ data: string }>`
      select data from studios where user_id = ${context.userId}
    `;
    if (!rows[0]) return emptyStudio();
    try {
      const parsed = JSON.parse(rows[0].data) as StudioData;
      return { ...emptyStudio(), ...parsed };
    } catch {
      return emptyStudio();
    }
  });

export const saveStudio = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: StudioData) => {
    const encoded = JSON.stringify(input);
    if (encoded.length > 400_000) throw new Error("Studio is too large to save.");
    return encoded;
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      insert into studios (user_id, data)
      values (${context.userId}, ${data})
      on conflict (user_id) do update set data = excluded.data, updated_at = now()
    `;
    return { ok: true };
  });
