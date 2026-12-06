import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1.5 border border-transparent px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive [&>svg]:pointer-events-none [&>svg]:size-3! [&>svg]:[stroke-width:1.5]",
  {
    variants: {
      variant: {
        /** The accent fact, filled. Section 4's "discount" tag. */
        default: "bg-primary text-primary-foreground [a]:hover:bg-steel-200",
        /** Context that isn't a state: a model name, a platform. */
        secondary: "border-border text-muted-foreground [a]:hover:bg-accent",
        destructive: "border-destructive/50 text-destructive [a]:hover:bg-destructive/15",
        /** Finished. Steel-600 edges it; the word stays secondary, because
         *  done is not the thing on the screen to look at. */
        success: "border-steel-600 text-muted-foreground [a]:hover:bg-accent",
        /** Wants a person: needs changes, below buffer, awaiting you. */
        warning: "border-steel-200 bg-lum-raised text-warning-foreground [a]:hover:bg-accent",
        outline: "border-border text-foreground [a]:hover:bg-accent",
        ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
