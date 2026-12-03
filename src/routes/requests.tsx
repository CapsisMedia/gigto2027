import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/requests")({
  head: () => ({ meta: [{ title: "Custom requests — Gig To Do" }] }),
  component: RequestsPage,
});

function RequestsPage() {
  const requests = useMarket((s) => s.requests);
  const ops = useMarket((s) => s.ops);
  const name = useMarket((s) => s.account?.displayName ?? "");
  const addRequest = useMarket((s) => s.addRequest);
  const quoteRequest = useMarket((s) => s.quoteRequest);
  const setRequestStatus = useMarket((s) => s.setRequestStatus);
  const role = useMarket((s) => s.role);
  const gate = useGateAction();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(ops.categories[0]?.name ?? "Design");
  const [subcategory, setSubcategory] = useState(ops.categories[0]?.subs[0] ?? "");
  const [budget, setBudget] = useState("");
  const [detail, setDetail] = useState("");
  const [error, setError] = useState("");
  const [quote, setQuote] = useState("");

  const subs = ops.categories.find((row) => row.name === category)?.subs ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ops.permissions.customRequests) {
      setError("Custom requests are turned off in marketplace permissions.");
      return;
    }
    if (!gate("buyer")) return;
    if (title.trim().length < 8 || detail.trim().length < 24) {
      setError("Name the outcome and describe it in a sentence or two.");
      return;
    }
    addRequest({
      id: `req-${crypto.randomUUID()}`,
      title: title.trim(),
      category,
      subcategory: subcategory || subs[0] || "General",
      budget: budget.trim() || "Open",
      detail: detail.trim(),
      status: "Open",
      fromName: name || "Buyer",
      quote: "",
    });
    setTitle("");
    setDetail("");
    setBudget("");
    setError("");
    toast.success("Request posted. Freelancers can quote it.");
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Off menu"
        title="Custom service requests"
        lede="When no packaged gig fits, describe the outcome, the category, and a budget. A freelancer quotes. You accept or close it."
      />
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-3">
          {requests.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-surface px-5 py-10 text-center text-sm text-muted">
              No custom requests yet.
            </p>
          ) : (
            requests.map((request) => (
              <article key={request.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-pine">
                      {request.category} · {request.subcategory}
                    </p>
                    <h2 className="mt-1 font-medium">{request.title}</h2>
                    <p className="text-sm text-muted">
                      {request.fromName} · {request.budget}
                    </p>
                  </div>
                  <span className="rounded-full bg-foam px-3 py-1 text-sm font-medium text-pine">{request.status}</span>
                </div>
                <p className="mt-3 text-sm">{request.detail}</p>
                {request.quote ? <p className="mt-3 text-sm">Quote: {request.quote}</p> : null}
                {role === "freelancing" && request.status === "Open" ? (
                  <form
                    className="mt-4 flex flex-col gap-2 sm:flex-row"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!gate("freelancer")) return;
                      if (quote.trim().length < 8) return;
                      quoteRequest(request.id, quote.trim());
                      setQuote("");
                      toast.success("Quote attached.");
                    }}
                  >
                    <input
                      value={quote}
                      onChange={(event) => setQuote(event.target.value)}
                      placeholder="Price, days, and what you will deliver"
                      className={fieldClass}
                      aria-label={`Quote for ${request.title}`}
                    />
                    <button type="submit" className="tap h-11 shrink-0 rounded-full bg-pine px-4 text-sm font-semibold text-surface">
                      Send quote
                    </button>
                  </form>
                ) : null}
                {role === "hiring" && request.status === "Quoted" ? (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      className="tap h-11 rounded-full bg-ink px-4 text-sm font-medium text-paper"
                      onClick={() => setRequestStatus(request.id, "Accepted")}
                    >
                      Accept quote
                    </button>
                    <button
                      type="button"
                      className="tap h-11 rounded-full border border-line px-4 text-sm font-medium"
                      onClick={() => setRequestStatus(request.id, "Closed")}
                    >
                      Close
                    </button>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </div>
        <form onSubmit={submit} className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">Ask for the work</h2>
          <label className="mt-4 block text-sm font-medium">
            What done looks like
            <input value={title} onChange={(event) => setTitle(event.target.value)} className={cn(fieldClass, "mt-1.5")} />
          </label>
          <label className="mt-3 block text-sm font-medium">
            Category
            <select
              value={category}
              onChange={(event) => {
                const next = event.target.value;
                setCategory(next);
                setSubcategory(ops.categories.find((row) => row.name === next)?.subs[0] ?? "");
              }}
              className={cn(fieldClass, "mt-1.5")}
            >
              {ops.categories.filter((row) => !row.hidden).map((row) => (
                <option key={row.name}>{row.name}</option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm font-medium">
            Subcategory
            <select value={subcategory} onChange={(event) => setSubcategory(event.target.value)} className={cn(fieldClass, "mt-1.5")}>
              {subs.map((sub) => (
                <option key={sub}>{sub}</option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm font-medium">
            Budget
            <input value={budget} onChange={(event) => setBudget(event.target.value)} placeholder="$400 or open" className={cn(fieldClass, "mt-1.5")} />
          </label>
          <label className="mt-3 block text-sm font-medium">
            Detail
            <textarea value={detail} onChange={(event) => setDetail(event.target.value)} rows={4} className={cn(fieldClass, "mt-1.5 h-auto py-3")} />
          </label>
          {error ? <p className="mt-2 text-sm text-clay">{error}</p> : null}
          <button type="submit" className="tap mt-4 h-12 w-full rounded-full bg-pine text-sm font-semibold text-surface">
            Post request
          </button>
        </form>
      </div>
    </Container>
  );
}
