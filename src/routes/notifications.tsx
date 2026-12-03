import { createFileRoute } from "@tanstack/react-router";
import { emailEnabled } from "@/lib/ops";
import { allNotices, useMarket } from "@/lib/market-store";
import { useShallow } from "zustand/react/shallow";
import { Container, PageIntro } from "@/components/bits";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Gig To Do" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const notices = useMarket(useShallow((s) => allNotices(s)));
  const ops = useMarket((s) => s.ops);
  const markNotice = useMarket((s) => s.markNotice);
  const markAll = useMarket((s) => s.markAllNotices);

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker="Inbox for events"
        title="Notifications"
        lede={`In-app events for this account. Order, message and dispute events are also emailed from ${ops.email.fromName} when the site has SMTP set up and that kind is switched on.`}
      />
      <div className="mt-4 flex justify-end">
        <button type="button" className="text-sm font-medium text-pine" onClick={markAll}>
          Mark all read
        </button>
      </div>
      <ul className="mt-4 flex flex-col gap-3">
        {notices.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-line bg-surface px-5 py-10 text-center text-sm text-muted">
            Nothing yet. Orders, messages, requests, and disputes show up here.
          </li>
        ) : (
          notices.map((notice) => {
            const mailed = !notice.id.startsWith("ln-") && emailEnabled(ops, notice.kind);
            return (
              <li key={notice.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted">{notice.kind}</p>
                    <a href={notice.href} className="mt-1 block font-medium hover:text-pine" onClick={() => markNotice(notice.id)}>
                      {notice.title}
                    </a>
                    <p className="text-sm text-muted">{notice.body}</p>
                  </div>
                  <div className="text-right text-xs">
                    <p className={notice.read ? "text-muted" : "font-medium text-pine"}>{notice.read ? "Read" : "New"}</p>
                    <p className="mt-1 text-muted">{mailed ? "Email on" : "Not emailed"}</p>
                    <p className="mt-1 text-muted">{notice.at}</p>
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </Container>
  );
}
