import type { Order } from "@/lib/market-store";

/** Short, truthful payment line for an order (status comes from the server). */
export function paymentLabel(order: Pick<Order, "demo" | "payment">): string {
  if (order.demo) return "Sample order · no payment taken";
  const p = order.payment;
  if (!p || p.status === "unpaid" || p.status === "expired" || p.status === "failed") return "Not paid yet";
  if (p.status === "pending") return "Card payment in progress";
  if (p.status === "review") return "Payment needs review";
  if (p.status === "refunded" || p.payoutState === "refunded" || p.payoutState === "reversed") return "Refunded";
  switch (p.payoutState) {
    case "held":
      return "Paid · held until the buyer accepts";
    case "blocked":
      return "Paid · payout on hold (dispute)";
    case "awaiting_seller":
      return "Approved · waiting for the freelancer's payout setup";
    case "releasing":
      return "Approved · paying the freelancer";
    case "released":
      return "Paid out to the freelancer";
    default:
      return "Paid";
  }
}
