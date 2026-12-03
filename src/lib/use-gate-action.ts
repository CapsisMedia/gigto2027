import { useNavigate } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useMarket } from "@/lib/market-store";

/** Returns true when the visitor has an account and has chosen buyer, freelancer, or both. */
export function useGateAction() {
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();
  const account = useMarket((s) => s.account);
  const accountLoaded = useMarket((s) => s.accountLoaded);

  return (need?: "buyer" | "freelancer") => {
    if (isPending || (user && !accountLoaded)) return false;
    if (!user) {
      void navigate({ to: "/login" });
      return false;
    }
    if (!account || (need === "buyer" && !account.buyer) || (need === "freelancer" && !account.freelancer)) {
      void navigate({ to: "/account" });
      return false;
    }
    return true;
  };
}
