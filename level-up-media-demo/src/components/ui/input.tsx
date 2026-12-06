import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

/**
 * A text field.
 *
 * The raised fill is what separates a field from the page: the theme's
 * cards are transparent line drawings, so a bordered transparent box would
 * read as another frame rather than as somewhere to type. Height stays at
 * 44px on every screen -- see the note on Button.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-input bg-lum-raised px-3 py-1 text-base text-foreground transition-colors outline-none",
        "file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "placeholder:text-muted-foreground",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
        "aria-invalid:border-destructive aria-invalid:focus-visible:outline-destructive",
        "md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
