import { cn } from "@/lib/utils";

/**
 * The blueprint frame: the LUM theme's signature object.
 *
 * Every card and panel is a transparent line drawing -- a 1px hairline
 * border, no fill, no shadow, square corners -- with four registration
 * marks sitting just outside it.
 *
 * The marks come from the `.lum-marks` class rather than from four child
 * elements, so a Frame can be a flex row, a grid, or a component that
 * takes a render prop, without the corners turning into layout children
 * that get spaced and placed along with the real content. See the comment
 * on that class in globals.css for why it is drawn the way it is.
 *
 * See `.blueprint` / `.corner` in the handoff's reference/base-styles.css.
 */
export function Frame({
  className,
  as: Tag = "div",
  marks = true,
  ...rest
}: React.HTMLAttributes<HTMLElement> & {
  /** For when the frame is a real section or article rather than a box. */
  as?: "div" | "section" | "article" | "aside" | "li" | "figure";
  /**
   * Off for a frame drawn inside another one, where a second set of marks
   * reads as clutter rather than as structure.
   */
  marks?: boolean;
}) {
  return (
    <Tag
      className={cn("relative border border-border", marks && "lum-marks", className)}
      {...rest}
    />
  );
}
