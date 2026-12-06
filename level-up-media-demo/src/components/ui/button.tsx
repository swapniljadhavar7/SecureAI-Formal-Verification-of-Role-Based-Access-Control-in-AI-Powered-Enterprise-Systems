import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * The button.
 *
 * Labels are set in the condensed face, uppercase: the theme reserves caps
 * for headings and button labels, and nothing else. The primary variant
 * wears the registration marks, which is what makes a page's one real
 * action look like the same kind of object as the frames around it.
 *
 * Height is the one thing that doesn't shrink on a wide screen any more.
 * The handoff puts every button at 44px or taller, and a control that is
 * comfortable on a phone and cramped on a laptop was only ever comfortable
 * by accident.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-transparent bg-clip-padding font-display text-[15px] font-semibold tracking-[0.02em] whitespace-nowrap uppercase transition-[background-color,color,border-color,opacity] duration-quick ease-out-quart outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:[stroke-width:1.5] [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "lum-marks bg-primary text-primary-foreground hover:bg-steel-200 active:bg-steel-400",
        outline:
          "border-border text-foreground hover:bg-accent aria-expanded:bg-accent",
        secondary:
          "border-border bg-lum-raised text-foreground hover:bg-accent aria-expanded:bg-accent",
        ghost: "text-primary hover:bg-accent aria-expanded:bg-accent",
        destructive:
          "border-destructive/40 text-destructive hover:bg-destructive/15 focus-visible:outline-destructive",
        /** Inline in prose, so it keeps the body face and its own case. */
        link: "font-sans text-[inherit] font-medium tracking-normal normal-case text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-8 gap-1 px-2 text-[13px] [&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-9 gap-1.5 px-3 text-[14px] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-12 gap-2 px-6 text-[17px]",
        icon: "size-11",
        "icon-xs": "size-8 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-12",
      },
    },
    compoundVariants: [
      // The marks straddle the corners, so they need room: on the small
      // sizes they would collide with whatever sits beside the button.
      { variant: "default", size: "xs", className: "lum-marks-off" },
      { variant: "default", size: "icon-xs", className: "lum-marks-off" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
