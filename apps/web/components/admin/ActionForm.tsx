"use client";

import { type ReactNode, useActionState, useState } from "react";

import type { ActionResult } from "@/app/[locale]/admin/actions";
import { Button } from "@/components/ui/button";

type Props = {
  action: (state: ActionResult, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  id: string;
  /** What the button asks after a first press; without it, one press is enough. */
  confirm?: string;
  variant?: "default" | "outline" | "destructive";
};

/** One button in the back office's list, with what went wrong beside it. */
export const ActionForm = ({ action, children, id, confirm, variant = "outline" }: Props) => {
  const [result, submit, pending] = useActionState(action, null);
  const [armed, setArmed] = useState(false);

  return (
    <form action={submit}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        size="sm"
        variant={variant}
        disabled={pending}
        onBlur={() => setArmed(false)}
        onClick={(e) => {
          if (!confirm || armed) return;
          e.preventDefault();
          setArmed(true);
        }}
      >
        {armed ? confirm : children}
      </Button>
      {result && (
        <p role="alert" className="text-status-warn-text mt-1 text-xs">
          {result.message}
        </p>
      )}
    </form>
  );
};
