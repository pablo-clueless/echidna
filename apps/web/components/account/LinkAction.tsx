"use client";

import { useState } from "react";

import { type FormResult, postForm } from "./postForm";
import { Button } from "@/components/ui/button";

type Props = {
  endpoint: string;
  data: Record<string, string>;
  button: string;
  done: string;
  invalid: string;
  failed: string;
  destructive?: boolean;
};

/** Does what an emailed link asks for once its button is pressed, as mail scanners open links by themselves. */
export const LinkAction = ({
  endpoint,
  data,
  button,
  done,
  invalid,
  failed,
  destructive,
}: Props) => {
  const [result, setResult] = useState<FormResult | null>(null);
  const [sending, setSending] = useState(false);

  const act = async () => {
    setSending(true);
    setResult(await postForm(endpoint, data));
    setSending(false);
  };

  if (result === "ok") return <p role="status">{done}</p>;
  if (result === "invalid") return <p role="alert">{invalid}</p>;
  return (
    <div className="grid justify-items-center gap-2">
      <Button
        size="lg"
        variant={destructive ? "destructive" : "default"}
        disabled={sending}
        onClick={() => void act()}
      >
        {button}
      </Button>
      {result && (
        <p role="alert" className="text-status-fail-text text-sm">
          {failed}
        </p>
      )}
    </div>
  );
};
