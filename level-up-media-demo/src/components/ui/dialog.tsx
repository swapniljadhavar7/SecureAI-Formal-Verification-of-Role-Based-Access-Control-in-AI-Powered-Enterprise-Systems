"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogBackdrop({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-backdrop"
      className={cn(
        "fixed inset-0 z-50 bg-steel-900/70 ease-out-quart data-open:animate-in data-open:duration-medium data-open:fade-in-0 data-closed:animate-out data-closed:duration-quick data-closed:fade-out-0",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showClose = true,
  ...props
}: DialogPrimitive.Popup.Props & { showClose?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogBackdrop />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          className={cn(
            "[&>*:not([data-slot=dialog-header]):not([data-slot=dialog-body]):not([data-slot=dialog-footer])]:px-6 relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden border border-border bg-popover text-popover-foreground shadow-modal outline-hidden ease-out-quart data-open:animate-in data-open:duration-medium data-open:fade-in-0 data-open:zoom-in-95 data-open:slide-in-from-bottom-2 data-closed:animate-out data-closed:duration-quick data-closed:fade-out-0 data-closed:zoom-out-95",
            className,
          )}
          {...props}
        >
          {children}
          {showClose && (
            <DialogClose
              className="absolute top-3 right-3 z-10 flex size-11 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:[stroke-width:1.5]"
              aria-label="Close"
            >
              <XIcon className="size-4" />
            </DialogClose>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

/**
 * A dialog that slides in from the left edge and fills the height -- for
 * navigation on a phone. Same primitive, same backdrop, same close.
 */
function SheetContent({ className, children, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogBackdrop />
      <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex justify-start">
        <DialogPrimitive.Popup
          data-slot="sheet-content"
          className={cn(
            "relative flex h-full w-[min(18rem,85vw)] flex-col overflow-hidden border-r border-border bg-background shadow-modal outline-hidden ease-out-quart data-open:animate-in data-open:duration-medium data-open:slide-in-from-left data-closed:animate-out data-closed:duration-quick data-closed:slide-out-to-left",
            className,
          )}
          {...props}
        >
          {children}
          <DialogClose
            className="absolute top-2 right-2 z-10 flex size-11 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:[stroke-width:1.5]"
            aria-label="Close menu"
          >
            <XIcon className="size-4" />
          </DialogClose>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPrimitive.Portal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1 border-b p-6", className)}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-h4 pr-8", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("flex-1 overflow-y-auto p-6", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex items-center justify-end gap-2 border-t p-6", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  SheetContent,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
};
