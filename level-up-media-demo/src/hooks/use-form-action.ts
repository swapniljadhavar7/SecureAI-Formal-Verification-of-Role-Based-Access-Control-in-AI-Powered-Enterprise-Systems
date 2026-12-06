"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { FormActionState } from "@/lib/form-errors";

/**
 * Runs a server action from a form's submit event, once the form's own
 * validation has let the submit through. Everything that follows a result
 * -- the toast, a redirect, marking the form clean -- happens right here
 * in the handler, so nothing has to watch state from an effect.
 */
export function useFormAction<S extends FormActionState>(
  action: (prevState: S, formData: FormData) => Promise<S>,
  initial: S,
  handlers: { onSuccess?: (state: S) => void; onError?: (state: S) => void } = {}
) {
  const [state, setState] = useState<S>(initial);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      // An action that redirects resolves with nothing on the client; that
      // counts as success -- the navigation is already under way.
      const result: S = (await action(initial, formData)) ?? initial;
      setState(result);
      if (result.error) {
        toast.error(result.error);
        handlers.onError?.(result);
      } else {
        handlers.onSuccess?.(result);
      }
    });
  }

  return { state, pending, onSubmit };
}
