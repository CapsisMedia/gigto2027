import { useEffect, useRef } from "react";
import { getAccount, getStudio, saveStudio } from "@/lib/account.functions";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { snapshotStudio, useMarket } from "@/lib/market-store";

export function StudioSync() {
  const { user, isPending } = useCurrentUserState();
  const userId = user?.id ?? null;
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    if (isPending) return;
    if (!userId) {
      loadedFor.current = null;
      useMarket.getState().resetPersonal();
      return;
    }
    let cancel = false;
    loadedFor.current = null;
    void (async () => {
      try {
        const [account, studio] = await Promise.all([getAccount(), getStudio()]);
        if (cancel) return;
        useMarket.getState().hydrate(account, studio);
        loadedFor.current = userId;
      } catch {
        if (!cancel) useMarket.getState().hydrate(null, null);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [userId, isPending]);

  // Shared marketplace data: public listings for everyone, plus this
  // account's orders/notices when signed in. Polls so the other party's
  // changes (payment held, delivery, messages) show up without a reload.
  useEffect(() => {
    if (isPending) return;
    void useMarket.getState().refreshMarket();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void useMarket.getState().refreshMarket();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [userId, isPending]);

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = useMarket.subscribe((state, prev) => {
      if (loadedFor.current !== userId) return;
      if (JSON.stringify(snapshotStudio(state)) === JSON.stringify(snapshotStudio(prev))) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const current = useMarket.getState();
        if (loadedFor.current !== userId) return;
        void saveStudio({ data: snapshotStudio(current) }).catch(() => undefined);
      }, 350);
    });
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, [userId]);

  return null;
}
