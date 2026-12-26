"use client";

import { useActionState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addUser } from "@/app/[locale]/admin/actions";
import { localeNames, routing } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Adds someone before they sign up themselves. */
export const AddUserForm = () => {
  const [result, submit, pending] = useActionState(addUser, null);
  return (
    <form action={submit} aria-label="Add a user" className="grid gap-3 border p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-56 flex-1 gap-1.5">
          <Label htmlFor="add-email">Email</Label>
          <Input
            id="add-email"
            name="email"
            type="email"
            autoComplete="off"
            required
            maxLength={254}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="add-locale">Language</Label>
          <Select name="locale" defaultValue={routing.defaultLocale}>
            <SelectTrigger id="add-locale" className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {routing.locales.map((l) => (
                <SelectItem key={l} value={l} lang={l}>
                  {localeNames[l]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={pending}>
          Add user
        </Button>
      </div>
      <label className="flex w-fit items-center gap-2 text-sm">
        <input type="checkbox" name="invite" defaultChecked className="accent-primary size-4" />
        Email them an invitation
      </label>
      {result && (
        <p
          role={result.ok ? "status" : "alert"}
          className={cn("text-sm", !result.ok && "text-status-warn-text")}
        >
          {result.message}
        </p>
      )}
    </form>
  );
};
