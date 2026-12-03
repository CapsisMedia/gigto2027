import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { money } from "@/data/catalog";
import { useMarket, type OrderMessage, type OrderStatus } from "@/lib/market-store";
import { paymentLabel } from "@/lib/payments/labels";
import { useGateAction } from "@/lib/use-gate-action";
import { Container, fieldClass, PageIntro } from "@/components/bits";
import { cn } from "@/lib/cn";
import { CardPayment } from "@/components/card-payment";

export const Route = createFileRoute("/orders/$orderId")({
  head: () => ({ meta: [{ title: "Order — Gig To Do" }] }),
  component: OrderPage,
});

function OrderPage() {
  const { orderId } = Route.useParams();
  const order = useMarket((s) => s.orders.find((item) => item.id === orderId));
  const ops = useMarket((s) => s.ops);
  const reviews = useMarket((s) => s.reviews);
  const disputes = useMarket((s) => s.disputes);
  const name = useMarket((s) => s.account?.displayName ?? "You");
  const setStatus = useMarket((s) => s.setOrderStatus);
  const addFile = useMarket((s) => s.addOrderFile);
  const removeFile = useMarket((s) => s.removeOrderFile);
  const openDispute = useMarket((s) => s.openDispute);
  const addReview = useMarket((s) => s.addReview);
  const refreshMarket = useMarket((s) => s.refreshMarket);
  const [cancelling, setCancelling] = useState(false);
  const gate = useGateAction();
  const [fileNote, setFileNote] = useState("");
  const [reason, setReason] = useState("Not what was ordered");
  const [detail, setDetail] = useState("");
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");

  if (!order) {
    return (
      <Container className="py-16">
        <h1 className="font-display text-4xl">That order is not on this account</h1>
        <p className="mt-2 text-sm text-muted">Orders are visible to the buyer, the freelancer, and the site operator.</p>
        <Link to="/workspace" className="mt-4 inline-flex text-sm font-medium text-pine">
          Back to the studio
        </Link>
      </Container>
    );
  }

  const dispute = disputes.find((item) => item.orderId === order.id);
  const mine = reviews.find((item) => item.orderId === order.id);
  const total = order.price + (order.fee ?? 0);
  const paidOut = order.payment?.payoutState === "released";
  const canCancel =
    order.status !== "Cancelled" &&
    !paidOut &&
    ((order.side === "buying" && order.status === "Active") || (order.side === "selling" && order.status !== "Completed"));

  async function cancel() {
    const paid = order!.payment?.status === "paid";
    const question = paid
      ? "Cancel this order and refund the card payment to the buyer through Stripe?"
      : "Cancel this order?";
    if (!window.confirm(question)) return;
    setCancelling(true);
    try {
      const { cancelOrderFn } = await import("@/lib/market/market.functions");
      const result = await cancelOrderFn({ data: { orderId: order!.id } });
      toast.success(result === "refunded" ? "Order cancelled and refunded through Stripe." : "Order cancelled.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel the order.");
    } finally {
      setCancelling(false);
      await refreshMarket();
    }
  }

  function share(file: File) {
    if (!gate()) return;
    addFile(order!.id, {
      id: `file-${crypto.randomUUID()}`,
      name: file.name,
      size: file.size,
      note: fileNote.trim() || "Shared on the order",
      at: "Just now",
    });
    setFileNote("");
    toast.success("File attached to the order.");
  }

  return (
    <Container className="py-8 md:py-10">
      <PageIntro
        kicker={order.side === "buying" ? "Buying" : "Delivering"}
        title={order.title}
        lede={`${order.packageName} with ${order.withName}. Due ${order.due}.${order.demo ? " Sample order: no payment is taken and no freelancer receives it." : ""}`}
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="text-sm text-muted">{order.note}</p>
              <p className="font-display text-3xl tabular-nums">{money(total)}</p>
            </div>
            <p className="mt-2 text-sm text-muted tabular-nums">
              Package {money(order.price)} · buyer fee {money(order.fee ?? 0)}
            </p>
            <p className="mt-3 text-sm font-medium text-pine">
              {order.status} · {paymentLabel(order)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {order.side === "buying" && (order.status === "Delivered" || order.status === "Revision") ? (
                <StatusButton label="Approve" status="Completed" onPick={setStatus} id={order.id} />
              ) : null}
              {order.side === "buying" && order.status === "Delivered" ? (
                <StatusButton label="Request revision" status="Revision" onPick={setStatus} id={order.id} />
              ) : null}
              {order.side === "selling" && (order.status === "Active" || order.status === "Revision") ? (
                <StatusButton label="Mark delivered" status="Delivered" onPick={setStatus} id={order.id} />
              ) : null}
              {canCancel ? (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => void cancel()}
                  className="tap h-11 rounded-full border border-line px-4 text-sm font-medium text-clay disabled:opacity-60"
                >
                  {cancelling ? "Cancelling…" : order.payment?.status === "paid" ? "Cancel and refund" : "Cancel order"}
                </button>
              ) : null}
            </div>
          </section>

          {order.demo ? null : <CardPayment orderId={order.id} paymentKey={`${order.status}-${order.payment?.status}-${order.payment?.payoutState}`} />}

          <OrderMessages orderId={order.id} />

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-display text-2xl">Files</h2>
            <p className="mt-1 text-sm text-muted">
              Share a deliverable or a reference. The name and size stay on the order; the file itself stays on this device.
            </p>
            <ul className="mt-4 space-y-2">
              {(order.files ?? []).length === 0 ? <li className="text-sm text-muted">Nothing shared yet.</li> : null}
              {(order.files ?? []).map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
                  <span className="text-sm">
                    {file.name}
                    <span className="text-muted"> · {Math.max(1, Math.round(file.size / 1024))} KB · {file.note}</span>
                  </span>
                  <button type="button" className="text-sm text-clay" onClick={() => removeFile(order.id, file.id)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <label className="mt-4 block text-sm font-medium">
              Note
              <input value={fileNote} onChange={(event) => setFileNote(event.target.value)} className={cn(fieldClass, "mt-1.5")} />
            </label>
            <label className="tap mt-3 inline-flex h-11 cursor-pointer items-center rounded-full bg-ink px-4 text-sm font-medium text-paper">
              Attach a file
              <input
                type="file"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) share(file);
                  event.target.value = "";
                }}
              />
            </label>
          </section>

          {ops.permissions.reviews && order.status === "Completed" && order.side === "buying" ? (
            <section className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-display text-2xl">Review</h2>
              {mine ? (
                <p className="mt-2 text-sm">
                  You rated this {mine.rating} / 5. {mine.text}
                </p>
              ) : (
                <form
                  className="mt-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!gate()) return;
                    if (review.trim().length < 12) return;
                    addReview({
                      id: `rev-${crypto.randomUUID()}`,
                      gigId: order.gigId,
                      orderId: order.id,
                      author: name,
                      rating,
                      text: review.trim(),
                      packageName: order.packageName,
                      when: "Just now",
                    });

                  }}
                >
                  <label className="block text-sm font-medium">
                    Stars
                    <select
                      value={rating}
                      onChange={(event) => setRating(Number(event.target.value))}
                      className={cn(fieldClass, "mt-1.5")}
                    >
                      {[5, 4, 3, 2, 1].map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <textarea
                    value={review}
                    onChange={(event) => setReview(event.target.value)}
                    rows={3}
                    className={cn(fieldClass, "mt-3 h-auto py-3")}
                    placeholder="What arrived, and what you would tell the next buyer."
                  />
                  <button type="submit" className="tap mt-3 h-11 rounded-full bg-pine px-4 text-sm font-semibold text-surface">
                    Publish review
                  </button>
                </form>
              )}
            </section>
          ) : null}
        </div>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">Dispute</h2>
          <p className="mt-1 text-sm text-muted">
            Open within {ops.config.disputeWindowDays} days if the delivery misses the note. While a dispute is open the
            freelancer is not paid; the site operator resolves it or refunds the buyer through Stripe.
          </p>
          {dispute ? (
            <p className="mt-4 text-sm">
              <span className="font-medium">{dispute.status}.</span> {dispute.reason}. {dispute.resolution}
            </p>
          ) : order.status === "Cancelled" ? (
            <p className="mt-4 text-sm text-muted">This order is cancelled.</p>
          ) : (
            <form
              className="mt-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!gate()) return;
                if (detail.trim().length < 12) return;
                openDispute({
                  id: `dsp-${crypto.randomUUID()}`,
                  orderId: order.id,
                  orderTitle: order.title,
                  reason,
                  detail: detail.trim(),
                  status: "Open",
                  resolution: "",
                });

              }}
            >
              <label className="block text-sm font-medium">
                Reason
                <select value={reason} onChange={(event) => setReason(event.target.value)} className={cn(fieldClass, "mt-1.5")}>
                  <option>Not what was ordered</option>
                  <option>Late</option>
                  <option>Files missing</option>
                  <option>Other</option>
                </select>
              </label>
              <textarea
                value={detail}
                onChange={(event) => setDetail(event.target.value)}
                rows={4}
                className={cn(fieldClass, "mt-3 h-auto py-3")}
                placeholder="What was promised, and what arrived."
              />
              <button type="submit" className="tap mt-3 h-11 w-full rounded-full border border-line text-sm font-medium">
                Open dispute
              </button>
            </form>
          )}
          <Link to="/disputes" className="mt-4 inline-flex text-sm font-medium text-pine">
            All disputes
          </Link>
        </section>
      </div>
    </Container>
  );
}

function StatusButton({
  label,
  status,
  id,
  onPick,
}: {
  label: string;
  status: OrderStatus;
  id: string;
  onPick: (id: string, status: OrderStatus) => void;
}) {
  return (
    <button
      type="button"
      className="tap h-11 rounded-full border border-line px-4 text-sm font-medium"
      onClick={() => {
        onPick(id, status);
        toast.success(label);
      }}
    >
      {label}
    </button>
  );
}

function OrderMessages({ orderId }: { orderId: string }) {
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const { getOrderMessagesFn } = await import("@/lib/market/market.functions");
      setMessages(await getOrderMessagesFn({ data: { orderId } }));
    } catch {
      /* not signed in or not a party */
    }
  }, [orderId]);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      const { postOrderMessageFn } = await import("@/lib/market/market.functions");
      await postOrderMessageFn({ data: { orderId, text: body } });
      setText("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send the message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-display text-2xl">Messages</h2>
      <p className="mt-1 text-sm text-muted">Visible to the buyer, the freelancer, and the site operator.</p>
      <ul className="mt-4 space-y-2">
        {messages.length === 0 ? <li className="text-sm text-muted">No messages yet.</li> : null}
        {messages.map((message) => (
          <li
            key={message.id}
            className={cn("rounded-xl px-3 py-2 text-sm", message.from === "me" ? "ml-8 bg-foam" : "mr-8 border border-line")}
          >
            <p className="text-xs text-muted">
              {message.name} · {message.at}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{message.text}</p>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={cn(fieldClass, "flex-1")}
          placeholder="Write to the other party"
          aria-label="Message"
        />
        <button type="submit" disabled={busy} className="tap h-11 rounded-full bg-ink px-4 text-sm font-medium text-paper disabled:opacity-60">
          Send
        </button>
      </form>
    </section>
  );
}
