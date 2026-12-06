"use client";

import { usePathname } from "next/navigation";

/**
 * One entrance for every route: the incoming page fades and rises over
 * the medium duration, keyed on the path so moving between dashboard
 * sections (and arriving from the landing page) reads as the next screen
 * settling in rather than a jump cut. Pages don't animate themselves.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-in flex min-h-full flex-1 flex-col">
      {children}
    </div>
  );
}
