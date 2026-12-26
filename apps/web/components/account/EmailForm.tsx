"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { type FormResult, postForm } from "./postForm";
import { Textarea } from "@/components/ui/textarea";
import { MAX_NOTE } from "@/lib/waitlist/limits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  endpoint: string;
  submit: string;
  sentTitle: string;
  sentBody: string;
  /** Label of the optional note; without it there is no note. */
  note?: string;
  /** Shown under the form until it is sent. */
  children?: ReactNode;
};

/** Asks for an email address and says to check the inbox, whether or not the address was known. */
export const EmailForm = ({ endpoint, submit, sentTitle, sentBody, note, children }: Props) => {
  const t = useTranslations("Waitlist");
  const tForms = useTranslations("Forms");
  const locale = useLocale();
  const id = useId();
  const [result, setResult] = useState<FormResult | null>(null);
  const [sending, setSending] = useState(false);

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setSending(true);
    setResult(await postForm(endpoint, { ...data, locale }));
    setSending(false);
  };

  if (result === "ok") {
    return (
      <div role="status" className="border-signal border-l-2 pl-4">
        <p className="font-medium">{sentTitle}</p>
        <p className="text-muted-foreground mt-1 text-sm">{sentBody}</p>
      </div>
    );
  }

  const error = result && tForms(result === "invalid" ? "failed" : result);
  return (
    <form onSubmit={(e) => void send(e)} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-email`}>{t("email")}</Label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          aria-invalid={result === "email"}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10"
        />
      </div>
      {note && (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-note`}>{note}</Label>
            <Textarea
              className="h-20 resize-none"
              id={`${id}-note`}
              name="note"
              maxLength={MAX_NOTE}
            />
          </div>
          {/* Out of sight and out of the tab order: only a bot fills it in. */}
          <div aria-hidden className="absolute left-[-9999px]">
            <input name="website" tabIndex={-1} autoComplete="off" />
          </div>
        </>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-status-fail-text text-sm">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={sending} className="h-10">
        {submit}
      </Button>
      {children}
    </form>
  );
};
