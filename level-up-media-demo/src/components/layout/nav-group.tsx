/** A small heading over a run of links. */
export function NavSectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 mb-1 px-3 text-[10px] font-semibold tracking-wider text-muted-foreground/70 uppercase first:mt-0">
      {children}
    </p>
  );
}
