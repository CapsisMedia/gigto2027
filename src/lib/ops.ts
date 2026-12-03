import type { Category } from "@/data/catalog";

export type NoticeKind = "order" | "message" | "dispute" | "request";

export type Notice = {
  id: string;
  kind: NoticeKind;
  title: string;
  body: string;
  href: string;
  at: string;
  read: boolean;
};

export type OrderFile = {
  id: string;
  name: string;
  size: number;
  note: string;
  at: string;
};

export type CustomRequest = {
  id: string;
  title: string;
  category: string;
  subcategory: string;
  budget: string;
  detail: string;
  status: "Open" | "Quoted" | "Accepted" | "Closed";
  fromName: string;
  quote: string;
};

export type Dispute = {
  id: string;
  orderId: string;
  orderTitle: string;
  reason: string;
  detail: string;
  status: "Open" | "In review" | "Resolved" | "Refunded";
  resolution: string;
};

export type WrittenReview = {
  id: string;
  gigId: string;
  orderId: string;
  author: string;
  rating: number;
  text: string;
  packageName: string;
  when: string;
};

export type Activity = {
  id: string;
  at: string;
  actor: string;
  action: string;
};

export type CategoryRow = {
  name: string;
  subs: string[];
  hidden: boolean;
};

export type UserStanding = "Active" | "Warned" | "Suspended";

export type Ops = {
  operator: boolean;
  brand: "studio" | "ink" | "clay";
  brandName: string;
  tagline: string;
  announcement: string;
  homeHeadline: string;
  homeLede: string;
  commissionPct: number;
  buyerFeePct: number;
  payments: {
    card: boolean;
    bank: boolean;
    manual: boolean;
    provider: "Manual ledger" | "Stripe-compatible" | "PayPal-compatible";
  };
  email: {
    orders: boolean;
    messages: boolean;
    disputes: boolean;
    requests: boolean;
    digest: "Off" | "Daily" | "Weekly";
    fromName: string;
  };
  permissions: {
    buyersPostJobs: boolean;
    freelancersOfferGigs: boolean;
    contests: boolean;
    customRequests: boolean;
    reviews: boolean;
  };
  config: {
    requireVerifiedPayment: boolean;
    autoApproveListings: boolean;
    disputeWindowDays: number;
  };
  categories: CategoryRow[];
  hiddenListings: string[];
  userStatus: Record<string, UserStanding>;
  activity: Activity[];
};

export const TAXONOMY: { name: Category; subs: string[] }[] = [
  { name: "Design", subs: ["Brand identity", "Product UI", "Illustration"] },
  { name: "Development", subs: ["Web apps", "Integrations", "Front-end"] },
  { name: "Writing", subs: ["Essays", "Product copy", "Scripts"] },
  { name: "Video", subs: ["Editing", "Motion", "Explainers"] },
  { name: "Marketing", subs: ["Launch pages", "Lifecycle", "Positioning"] },
  { name: "Audio", subs: ["Voice", "Sound design", "Podcasts"] },
  { name: "Business", subs: ["Research", "Offers", "Operations"] },
  { name: "AI", subs: ["Workflows", "Evaluation", "Assistants"] },
];

export const TALENT_FIT: Record<string, string[]> = {
  Design: ["brand", "logo", "ui", "figma", "design", "visual"],
  Development: ["react", "api", "typescript", "frontend", "node", "code"],
  Writing: ["copy", "essay", "script", "writing", "editorial"],
  Video: ["edit", "motion", "video", "storyboard"],
  Marketing: ["launch", "growth", "seo", "position", "campaign"],
  Audio: ["voice", "sound", "podcast", "audio", "mix"],
  Business: ["research", "offer", "ops", "strategy", "pricing"],
  AI: ["prompt", "model", "workflow", "eval", "assistant"],
};

export function blankOps(): Ops {
  return {
    operator: false,
    brand: "studio",
    brandName: "Gig To Do",
    tagline: "Hire the outcome, or the person.",
    announcement: "",
    homeHeadline: "Hire the outcome. Or find the person.",
    homeLede:
      "Fixed-price packages when you know the deliverable. Open briefs and proposals when the work needs a partner. A prize when you want options.",
    commissionPct: 10,
    buyerFeePct: 3,
    payments: { card: true, bank: false, manual: true, provider: "Manual ledger" },
    email: {
      orders: true,
      messages: true,
      disputes: true,
      requests: true,
      digest: "Daily",
      fromName: "Gig To Do",
    },
    permissions: {
      buyersPostJobs: true,
      freelancersOfferGigs: true,
      contests: true,
      customRequests: true,
      reviews: true,
    },
    config: { requireVerifiedPayment: false, autoApproveListings: true, disputeWindowDays: 14 },
    categories: TAXONOMY.map((row) => ({ name: row.name, subs: [...row.subs], hidden: false })),
    hiddenListings: [],
    userStatus: {},
    activity: [],
  };
}

export function subcategoryFor(
  category: string,
  id: string,
  tags: string[],
  categories: CategoryRow[],
): string {
  const subs = categories.find((row) => row.name === category)?.subs ?? ["General"];
  const hit = subs.find((sub) =>
    tags.some((tag) => {
      const a = sub.toLowerCase();
      const b = tag.toLowerCase();
      return a.includes(b) || b.includes(a);
    }),
  );
  if (hit) return hit;
  let n = 0;
  for (const ch of id) n += ch.charCodeAt(0);
  return subs[n % subs.length] ?? "General";
}

export function feeFor(price: number, pct: number) {
  return Math.round((price * pct) / 100);
}

export function emailEnabled(ops: Ops, kind: NoticeKind) {
  if (kind === "order") return ops.email.orders;
  if (kind === "message") return ops.email.messages;
  if (kind === "dispute") return ops.email.disputes;
  return ops.email.requests;
}
