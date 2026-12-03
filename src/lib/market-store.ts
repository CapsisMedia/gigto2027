import { create } from "zustand";
import { registerSellers, type Gig, type Job } from "@/data/catalog";
import { toast } from "sonner";
import {
  blankOps,
  type CustomRequest,
  type Dispute,
  type Notice,
  type NoticeKind,
  type Ops,
  type OrderFile,
  type WrittenReview,
} from "@/lib/ops";

export type Role = "hiring" | "freelancing";
export type OrderStatus = "Active" | "Delivered" | "Revision" | "Completed" | "Cancelled";

export type Order = {
  id: string;
  side: "buying" | "selling";
  gigId: string;
  title: string;
  withName: string;
  packageName: string;
  price: number;
  fee: number;
  status: OrderStatus;
  note: string;
  due: string;
  files: OrderFile[];
  /** Order on a built-in sample gig: no real freelancer, no card payment. */
  demo?: boolean;
  buyerName?: string;
  createdAt?: string;
  /** Card payment summary from the server (null = not paid by card). */
  payment?: { status: string; payoutState: string } | null;
};

/** A proposal someone sent on one of my briefs. */
export type ReceivedProposal = Proposal & { freelancerName: string; freelancerId: string };

export type OrderMessage = { id: string; from: "me" | "them"; name: string; text: string; at: string };

export type Proposal = {
  id: string;
  jobId: string;
  jobTitle: string;
  bid: string;
  days: number;
  letter: string;
  status: "Sent" | "Shortlisted" | "Declined";
};

export type ContestEntry = {
  id: string;
  contestId: string;
  title: string;
  concept: string;
};

export type ChatMessage = {
  id: string;
  from: "me" | "them";
  text: string;
  at: string;
};

export type Thread = {
  id: string;
  name: string;
  context: string;
  unread: boolean;
  messages: ChatMessage[];
};

export type AccountProfile = {
  displayName: string;
  buyer: boolean;
  freelancer: boolean;
};

/** Personal data kept per account (the "studio"); marketplace data lives on the server. */
export type StudioData = {
  role: Role;
  savedGigs: string[];
  savedSellers: string[];
  savedJobs: string[];
  entries: ContestEntry[];
  threads: Thread[];
  notices: Notice[];
  requests: CustomRequest[];
};

/** Shared marketplace state, loaded from the server (see `market.server.ts`). */
type MarketData = {
  me: string | null;
  orders: Order[];
  proposals: Proposal[];
  received: ReceivedProposal[];
  myGigs: Gig[];
  myJobs: Job[];
  marketGigs: Gig[];
  marketJobs: Job[];
  disputes: (Dispute & { mine?: boolean })[];
  reviews: WrittenReview[];
  serverNotices: Notice[];
  ops: Ops;
  hasOperator: boolean;
  adminUsers: { key: string; name: string; email: string; joined: string }[];
  siteStats: SiteStats | null;
  marketLoaded: boolean;
};

type Browse = { q: string; cat: string; sub: string };

type MarketState = StudioData &
  MarketData & {
    hintHidden: boolean;
    browse: Browse;
    account: AccountProfile | null;
    accountLoaded: boolean;
    setRole: (role: Role) => void;
    hideHint: () => void;
    setBrowse: (patch: Partial<Browse>) => void;
    toggleGig: (id: string) => void;
    toggleSeller: (id: string) => void;
    toggleJob: (id: string) => void;
    setOrderStatus: (id: string, status: OrderStatus) => void;
    addOrderFile: (orderId: string, file: OrderFile) => void;
    removeOrderFile: (orderId: string, fileId: string) => void;
    sendProposal: (proposal: Proposal) => Promise<boolean>;
    setProposalStatus: (id: string, status: Proposal["status"]) => void;
    addEntry: (entry: ContestEntry) => void;
    sendMessage: (threadId: string, text: string) => void;
    ensureThread: (thread: Thread) => void;
    markRead: (threadId: string) => void;
    addRequest: (request: CustomRequest) => void;
    quoteRequest: (id: string, quote: string) => void;
    setRequestStatus: (id: string, status: CustomRequest["status"]) => void;
    openDispute: (dispute: Dispute) => void;
    setDispute: (id: string, patch: Partial<Pick<Dispute, "status" | "resolution">>) => void;
    addReview: (review: WrittenReview) => void;
    markNotice: (id: string) => void;
    markAllNotices: () => void;
    patchOps: (patch: Partial<Ops>, action?: string) => void;
    setUserStanding: (id: string, standing: Ops["userStatus"][string]) => void;
    toggleListing: (id: string, hidden: boolean) => void;
    hydrate: (account: AccountProfile | null, studio: StudioData | null) => void;
    resetPersonal: () => void;
    applyAccount: (account: AccountProfile) => void;
    applyMarket: (snap: MarketSnapshotLike) => void;
    refreshMarket: () => Promise<void>;
  };

/** Shape returned by `getMarket` (kept structural to avoid importing server code). */
export type MarketSnapshotLike = {
  me: string | null;
  isOperator: boolean;
  hasOperator: boolean;
  ops: Ops;
  gigs: Gig[];
  jobs: Job[];
  sellers: import("@/data/catalog").Seller[];
  orders: Order[];
  proposals: Proposal[];
  received: ReceivedProposal[];
  disputes: (Dispute & { mine: boolean })[];
  reviews: WrittenReview[];
  notices: Notice[];
  users: { key: string; name: string; email: string; joined: string }[];
  siteStats: SiteStats | null;
};

export type SiteStats = {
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
};

function emptyPersonal(): StudioData {
  return {
    role: "hiring",
    savedGigs: [],
    savedSellers: [],
    savedJobs: [],
    entries: [],
    threads: [],
    notices: [],
    requests: [],
  };
}

function emptyMarket(): MarketData {
  return {
    me: null,
    orders: [],
    proposals: [],
    received: [],
    myGigs: [],
    myJobs: [],
    marketGigs: [],
    marketJobs: [],
    disputes: [],
    reviews: [],
    serverNotices: [],
    ops: blankOps(),
    hasOperator: false,
    adminUsers: [],
    siteStats: null,
    marketLoaded: false,
  };
}

function allowedRole(account: AccountProfile | null, role: Role): Role {
  if (!account) return "hiring";
  if (account.buyer && !account.freelancer) return "hiring";
  if (account.freelancer && !account.buyer) return "freelancing";
  return role;
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

/** Local-only notice (personal features that are not shared). */
function stamp(kind: NoticeKind, title: string, body: string, href: string): Notice {
  return {
    id: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    title,
    body,
    href,
    at: "Just now",
    read: false,
  };
}

function pushNotice(notices: Notice[], notice: Notice) {
  return [notice, ...notices].slice(0, 40);
}

function mergeStudio(studio: Partial<StudioData> | null): StudioData {
  const base = studio ?? {};
  const fresh = emptyPersonal();
  return {
    role: base.role ?? fresh.role,
    savedGigs: base.savedGigs ?? [],
    savedSellers: base.savedSellers ?? [],
    savedJobs: base.savedJobs ?? [],
    entries: base.entries ?? [],
    threads: base.threads ?? [],
    notices: (base.notices ?? []).filter((n) => n.id.startsWith("ln-")),
    requests: base.requests ?? [],
  };
}

export function snapshotStudio(state: MarketState): StudioData {
  return {
    role: state.role,
    savedGigs: state.savedGigs,
    savedSellers: state.savedSellers,
    savedJobs: state.savedJobs,
    entries: state.entries,
    threads: state.threads,
    notices: state.notices,
    requests: state.requests,
  };
}

/** All notices to show: the server's (shared events) then local ones. */
export function allNotices(state: Pick<MarketState, "serverNotices" | "notices">): Notice[] {
  return [...state.serverNotices, ...state.notices];
}

// Desk edits (often typed) are batched before saving to the server.
let opsPatch: Partial<Ops> = {};
let opsActions: string[] = [];
let opsTimer: ReturnType<typeof setTimeout> | null = null;

function flushOps() {
  opsTimer = null;
  const patch = opsPatch;
  const action = opsActions.join("; ") || undefined;
  opsPatch = {};
  opsActions = [];
  if (Object.keys(patch).length === 0) return;
  void act(async () => (await loadFns()).saveOpsFn({ data: { patch, action } }));
}

async function loadFns() {
  return import("@/lib/market/market.functions");
}

/** Run a server action, toast its error, then reload shared data. */
async function act(run: () => Promise<unknown>, success?: string): Promise<boolean> {
  try {
    await run();
    if (success) toast.success(success);
    return true;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Something went wrong.");
    return false;
  } finally {
    await useMarket.getState().refreshMarket();
  }
}

export const useMarket = create<MarketState>()((set, get) => ({
  ...emptyPersonal(),
  ...emptyMarket(),
  hintHidden: false,
  browse: { q: "", cat: "All", sub: "" },
  account: null,
  accountLoaded: false,
  setRole: (role) =>
    set((s) => {
      if (!s.account) return {};
      return { role: allowedRole(s.account, role) };
    }),
  hideHint: () => set({ hintHidden: true }),
  setBrowse: (patch) => set((s) => ({ browse: { ...s.browse, ...patch } })),
  toggleGig: (id) => set((s) => ({ savedGigs: toggle(s.savedGigs, id) })),
  toggleSeller: (id) => set((s) => ({ savedSellers: toggle(s.savedSellers, id) })),
  toggleJob: (id) => set((s) => ({ savedJobs: toggle(s.savedJobs, id) })),
  setOrderStatus: (id, status) => {
    set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) }));
    void act(async () => (await loadFns()).setOrderStatusFn({ data: { orderId: id, status } }));
  },
  addOrderFile: (orderId, file) => {
    void act(async () => (await loadFns()).updateOrderFilesFn({ data: { orderId, add: file } }));
  },
  removeOrderFile: (orderId, fileId) => {
    void act(async () => (await loadFns()).updateOrderFilesFn({ data: { orderId, removeId: fileId } }));
  },
  sendProposal: (proposal) =>
    act(async () =>
      (await loadFns()).sendProposalFn({
        data: { jobId: proposal.jobId, bid: proposal.bid, days: proposal.days, letter: proposal.letter },
      }),
    ),
  setProposalStatus: (id, status) => {
    void act(async () => (await loadFns()).setProposalStatusFn({ data: { id, status } }));
  },
  addEntry: (entry) =>
    set((s) => ({
      entries: [entry, ...s.entries.filter((item) => item.contestId !== entry.contestId)],
      notices: pushNotice(s.notices, stamp("request", "Contest entry saved", entry.title, `/contests/${entry.contestId}`)),
    })),
  sendMessage: (threadId, text) =>
    set((s) => ({
      threads: s.threads.map((thread) =>
        thread.id === threadId
          ? {
              ...thread,
              unread: false,
              messages: [...thread.messages, { id: `msg-${Date.now()}`, from: "me" as const, text, at: "Just now" }],
            }
          : thread,
      ),
    })),
  ensureThread: (thread) =>
    set((s) => {
      const existing = s.threads.find((item) => item.id === thread.id);
      if (!existing) return { threads: [thread, ...s.threads] };
      return {
        threads: s.threads.map((item) =>
          item.id === thread.id ? { ...item, unread: false, messages: [...item.messages, ...thread.messages] } : item,
        ),
      };
    }),
  markRead: (threadId) =>
    set((s) => ({
      threads: s.threads.map((thread) => (thread.id === threadId ? { ...thread, unread: false } : thread)),
    })),
  addRequest: (request) =>
    set((s) => ({
      requests: [request, ...s.requests],
      notices: pushNotice(s.notices, stamp("request", "Custom request posted", request.title, "/requests")),
    })),
  quoteRequest: (id, quote) =>
    set((s) => ({
      requests: s.requests.map((request) => (request.id === id ? { ...request, quote, status: "Quoted" } : request)),
    })),
  setRequestStatus: (id, status) =>
    set((s) => ({
      requests: s.requests.map((request) => (request.id === id ? { ...request, status } : request)),
    })),
  openDispute: (dispute) => {
    void act(
      async () =>
        (await loadFns()).openDisputeFn({ data: { orderId: dispute.orderId, reason: dispute.reason, detail: dispute.detail } }),
      "Dispute opened. Any payout stays on hold until it is settled.",
    );
  },
  setDispute: (id, patch) => {
    void act(
      async () =>
        (await loadFns()).setDisputeFn({ data: { id, status: patch.status ?? "In review", resolution: patch.resolution } }),
      patch.status === "Refunded" ? "Refunded through Stripe." : undefined,
    );
  },
  addReview: (review) => {
    void act(async () =>
      (await loadFns()).addReviewFn({ data: { orderId: review.orderId, rating: review.rating, text: review.text } }),
    );
  },
  markNotice: (id) => {
    set((s) => ({
      notices: s.notices.map((n) => (n.id === id ? { ...n, read: true } : n)),
      serverNotices: s.serverNotices.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    if (!id.startsWith("ln-")) void loadFns().then((f) => f.markNoticesFn({ data: { id } })).catch(() => undefined);
  },
  markAllNotices: () => {
    set((s) => ({
      notices: s.notices.map((n) => ({ ...n, read: true })),
      serverNotices: s.serverNotices.map((n) => ({ ...n, read: true })),
    }));
    void loadFns().then((f) => f.markNoticesFn({ data: { id: null } })).catch(() => undefined);
  },
  patchOps: (patch, action) => {
    if (patch.operator === true) {
      void act(async () => (await loadFns()).claimOperatorFn(), "You run this marketplace.");
      return;
    }
    set((s) => ({ ops: { ...s.ops, ...patch } }));
    opsPatch = { ...opsPatch, ...patch };
    if (action) opsActions.push(action);
    if (opsTimer) clearTimeout(opsTimer);
    opsTimer = setTimeout(flushOps, 600);
  },
  setUserStanding: (id, standing) => {
    set((s) => ({ ops: { ...s.ops, userStatus: { ...s.ops.userStatus, [id]: standing } } }));
    void act(async () => (await loadFns()).setStandingFn({ data: { key: id, standing } }));
  },
  toggleListing: (id, hidden) => {
    set((s) => ({
      ops: {
        ...s.ops,
        hiddenListings: hidden ? [...new Set([...s.ops.hiddenListings, id])] : s.ops.hiddenListings.filter((x) => x !== id),
      },
    }));
    void act(async () => (await loadFns()).setListingHiddenFn({ data: { id, hidden } }));
  },
  hydrate: (account, studio) =>
    set((s) => {
      const merged = mergeStudio(studio);
      return {
        ...merged,
        role: allowedRole(account, merged.role),
        account,
        accountLoaded: true,
        browse: s.browse,
        hintHidden: s.hintHidden,
      };
    }),
  resetPersonal: () =>
    set((s) => ({
      ...emptyPersonal(),
      orders: [],
      proposals: [],
      received: [],
      disputes: [],
      serverNotices: [],
      adminUsers: [],
      account: null,
      accountLoaded: true,
      browse: s.browse,
      hintHidden: s.hintHidden,
    })),
  applyAccount: (account) =>
    set((s) => ({
      account,
      accountLoaded: true,
      role: allowedRole(account, s.role),
    })),
  applyMarket: (snap) => {
    registerSellers(snap.sellers);
    const me = snap.me;
    set({
      me,
      myGigs: snap.gigs.filter((g) => me && g.postedBy === me).map((g) => ({ ...g, sellerId: "me" })),
      marketGigs: snap.gigs.filter((g) => !me || g.postedBy !== me),
      myJobs: snap.jobs.filter((j) => me && j.postedBy === me),
      marketJobs: snap.jobs.filter((j) => !me || j.postedBy !== me),
      orders: snap.orders,
      proposals: snap.proposals,
      received: snap.received,
      disputes: snap.disputes,
      reviews: snap.reviews,
      serverNotices: snap.notices,
      // Keep unsaved desk edits on top of what the server sent.
      ops: { ...snap.ops, ...opsPatch, operator: snap.isOperator },
      hasOperator: snap.hasOperator,
      adminUsers: snap.users,
      siteStats: snap.siteStats,
      marketLoaded: true,
    });
  },
  refreshMarket: async () => {
    try {
      const { getMarket } = await loadFns();
      const snap = (await getMarket()) as unknown as MarketSnapshotLike;
      get().applyMarket(snap);
    } catch (err) {
      // Keep the last good data; the next poll retries.
      console.warn("[market] refresh failed:", err instanceof Error ? err.message : err);
    }
  },
}));
