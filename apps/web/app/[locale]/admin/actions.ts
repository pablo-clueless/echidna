"use server";

import { refresh } from "next/cache";
import * as z from "zod";

import { add, type Decision, decide, type Entry, log, remove } from "@/lib/waitlist/store";
import { requireAdmin, unlockAdmin } from "@/lib/server/admin";
import { sendInvite } from "@/lib/waitlist/emails";
import { addInput } from "@/lib/waitlist/input";
import { adminEmail } from "@/lib/server/env";
import { db } from "@/lib/server/db";

/** What to tell the admin; `ok` when it is good news. */
export type ActionResult = { message: string; ok?: boolean } | null;

const id = z.uuid();

/** Emails an invitation. A failure goes in the log, as the row it would be shown on may be gone. */
const invite = async (entry: Entry, actor: string): Promise<boolean> => {
  try {
    await sendInvite(entry.email, entry.locale, entry.id);
    return true;
  } catch (error) {
    console.error("Invitation email failed:", error);
    await log(db(), actor, "could not email an invitation to", entry);
    return false;
  }
};

/** Opens the back office with a code from the authenticator app. */
export const unlock = async (_: ActionResult, form: FormData): Promise<ActionResult> => {
  const result = await unlockAdmin(String(form.get("code") ?? ""));
  if (result === "limited") return { message: "Too many tries. Wait 15 minutes." };
  if (result === "wrong") {
    return { message: "That code didn't work. Wait for the next one and try again." };
  }
  refresh();
  return null;
};

const setStatus = async (form: FormData, decision: Decision) => {
  const actor = await requireAdmin();
  return { actor, entry: await decide(db(), id.parse(form.get("id")), decision, actor) };
};

/** Approves someone and emails them their invitation. */
export const approve = async (_: ActionResult, form: FormData): Promise<ActionResult> => {
  const { actor, entry } = await setStatus(form, "approved");
  const sent = !entry || (await invite(entry, actor));
  refresh();
  return sent
    ? null
    : { message: "Approved, but the invitation email failed. They can sign in already." };
};

/** Declines someone, or takes their access back. */
export const decline = async (_: ActionResult, form: FormData): Promise<ActionResult> => {
  await setStatus(form, "declined");
  refresh();
  return null;
};

/** Lets someone in without the waitlist, and emails them an invitation if asked to. */
export const addUser = async (_: ActionResult, form: FormData): Promise<ActionResult> => {
  const actor = await requireAdmin();
  const input = addInput.safeParse({ email: form.get("email"), locale: form.get("locale") });
  if (!input.success) return { message: "Enter a valid email address." };
  const { email } = input.data;
  const entry = email === adminEmail() ? null : await add(db(), input.data, actor);
  if (!entry) return { message: `${email} already has access.` };
  const wanted = form.get("invite") === "on";
  const sent = wanted && (await invite(entry, actor));
  refresh();
  if (wanted && !sent) {
    return {
      message: `Added ${email}, but the invitation email failed. They can sign in already.`,
    };
  }
  return { ok: true, message: `Added ${email}${sent ? " and emailed their invitation" : ""}.` };
};

/** Deletes everything held about someone. */
export const erase = async (_: ActionResult, form: FormData): Promise<ActionResult> => {
  const actor = await requireAdmin();
  await remove(db(), id.parse(form.get("id")), actor);
  refresh();
  return null;
};
