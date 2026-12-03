import type { ReactNode } from "react";

/** App-wide client provider mounted once in `src/routes/__root.tsx`. Passthrough today. */
export function AuthProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
