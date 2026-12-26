"use client";

import { useActionState } from "react";

import { unlock } from "@/app/[locale]/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Takes the six-digit code that opens the back office. */
export const UnlockForm = () => {
  const [result, submit, pending] = useActionState(unlock, null);
  return (
    <form action={submit} className="grid gap-3">
      <Label htmlFor="code">Six-digit code</Label>
      <Input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        required
        className="h-10 font-mono tracking-widest"
      />
      {result && (
        <p role="alert" className="text-status-fail-text text-sm">
          {result.message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        Open the back office
      </Button>
    </form>
  );
};
