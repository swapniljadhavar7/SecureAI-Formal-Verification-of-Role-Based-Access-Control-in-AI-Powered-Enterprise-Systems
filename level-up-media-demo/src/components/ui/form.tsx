"use client"

import { Form as FormPrimitive } from "@base-ui/react/form"
import { cn } from "@/lib/utils"

/**
 * A form whose fields validate themselves (see Field) and which can show
 * errors the server sent back, keyed by field name, in the fields they
 * belong to. Works with a server action the same way a plain <form> does.
 */
function Form({ className, ...props }: FormPrimitive.Props) {
  return (
    <FormPrimitive
      data-slot="form"
      className={cn("flex flex-col gap-8", className)}
      {...props}
    />
  )
}

export { Form }
