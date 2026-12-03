import { useMemo } from "react";
import { GIGS, JOBS, type Gig, type Job } from "@/data/catalog";
import { useMarket } from "@/lib/market-store";

/** Every gig a visitor can browse: mine, other accounts' (shared), then the sample catalog. */
export function useAllGigs(): Gig[] {
  const mine = useMarket((s) => s.myGigs);
  const market = useMarket((s) => s.marketGigs);
  return useMemo(() => [...mine, ...market, ...GIGS], [mine, market]);
}

export function useAllJobs(): Job[] {
  const mine = useMarket((s) => s.myJobs);
  const market = useMarket((s) => s.marketJobs);
  return useMemo(() => [...mine, ...market, ...JOBS], [mine, market]);
}
