import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMarket } from "@/lib/market-store";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass, Monogram } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/inbox")({
  head: () => ({ meta: [{ title: "Inbox — Gig To Do" }] }),
  component: InboxPage,
});

function InboxPage() {
  const threads = useMarket((s) => s.threads);
  const sendMessage = useMarket((s) => s.sendMessage);
  const markRead = useMarket((s) => s.markRead);
  const gate = useGateAction();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const active = threads.find((thread) => thread.id === activeId) ?? null;

  return (
    <Container className="py-6 md:py-10">
      <h1 className="font-display text-4xl tracking-tight">Inbox</h1>
      <p className="mt-2 text-sm text-muted">Orders, invites, and questions share one list.</p>
      <div className="mt-6 grid overflow-hidden rounded-2xl border border-line bg-surface md:min-h-[32rem] md:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className={cn("border-line md:border-r", active ? "hidden md:block" : "block")}>
          <ul>
            {threads.map((thread) => (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(thread.id);
                    markRead(thread.id);
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-4 text-left",
                    active?.id === thread.id ? "bg-foam" : "hover:bg-sand",
                  )}
                >
                  <Monogram name={thread.name} className="size-10 text-sm" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium">{thread.name}</span>
                      {thread.unread ? <span className="size-2 shrink-0 rounded-full bg-clay" /> : null}
                    </span>
                    <span className="block truncate text-xs text-muted">{thread.context}</span>
                    <span className="mt-1 block truncate text-sm text-muted">
                      {thread.messages[thread.messages.length - 1]?.text}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className={cn("flex min-h-[28rem] flex-col", active ? "flex" : "hidden md:flex")}>
          {active ? (
            <>
              <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                <button type="button" className="text-sm font-medium text-pine md:hidden" onClick={() => setActiveId(null)}>
                  Back
                </button>
                <div>
                  <p className="font-medium">{active.name}</p>
                  <p className="text-xs text-muted">{active.context}</p>
                </div>
              </header>
              <div className="flex flex-1 flex-col gap-3 overflow-auto px-4 py-4">
                {active.messages.map((message) => (
                  <p
                    key={message.id}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-4 py-3 text-sm",
                      message.from === "me" ? "ml-auto bg-ink text-paper" : "bg-sand text-ink",
                    )}
                  >
                    {message.text}
                    <span className={cn("mt-1 block text-xs", message.from === "me" ? "text-paper/70" : "text-muted")}>
                      {message.at}
                    </span>
                  </p>
                ))}
              </div>
              <form
                className="flex gap-2 border-t border-line p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!gate()) return;
                  const text = draft.trim();
                  if (!text) return;
                  sendMessage(active.id, text);
                  setDraft("");
                }}
              >
                <label className="sr-only" htmlFor="reply">
                  Reply
                </label>
                <input
                  id="reply"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={`Reply to ${active.name}`}
                  className={cn(fieldClass, "flex-1")}
                />
                <button type="submit" className="tap h-11 rounded-full bg-pine px-4 text-sm font-semibold text-surface">
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="m-auto max-w-xs px-6 text-center text-sm text-muted">
              Choose a conversation, or order a gig to start one.
            </div>
          )}
        </section>
      </div>
    </Container>
  );
}
