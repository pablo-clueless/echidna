import "server-only";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";

import { appUrl, authSecret } from "@/lib/server/env";
import { sendEmail } from "@/lib/server/email";
import { sign } from "@/lib/server/crypto";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/server/db";
import { findId } from "./store";

type Kind = "invite" | "signIn";

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** The signature in the link that deletes an entry; it works for as long as the entry exists. */
export const deleteSignature = (id: string): string => sign(authSecret(), "leave", id);

const send = async (
  kind: Kind,
  to: string,
  language: string | undefined,
  link: string,
  entryId: string | null,
) => {
  const locale = hasLocale(routing.locales, language) ? language : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "Emails" });
  const url = `${appUrl()}/${locale}${link}`;
  const erase =
    entryId &&
    `${appUrl()}/${locale}/account/delete?id=${entryId}&signature=${deleteSignature(entryId)}`;
  const subject = t(`${kind}.subject`);
  const body = t(`${kind}.body`);
  const button = t(`${kind}.button`);
  const footer = t("delete");
  const text = [body, `${button}: ${url}`, ...(erase ? [`${footer}: ${erase}`] : [])].join("\n\n");
  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;padding:32px 16px;background:#f5f5f3;font-family:system-ui,sans-serif;color:#111">
<div style="max-width:480px;margin:auto;padding:32px;background:#fff;border:1px solid #ddd">
<p style="margin:0 0 24px;font-weight:600">Echidna</p>
<p style="margin:0 0 24px;line-height:1.5">${escapeHtml(body)}</p>
<p style="margin:0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;text-decoration:none">${escapeHtml(button)}</a></p>
${erase ? `<p style="margin:32px 0 0;font-size:12px"><a href="${escapeHtml(erase)}" style="color:#666">${escapeHtml(footer)}</a></p>` : ""}
</div></body></html>`;
  await sendEmail({ to, subject, text, html });
};

/** Tells someone the admin added that they can sign in. */
export const sendInvite = (to: string, locale: string, id: string) =>
  send("invite", to, locale, "/sign-in", id);

/** Sends a sign-in link. It leads to a page with a button, as mail scanners open links and would use it up. */
export const sendSignIn = async (to: string, token: string, locale?: string) =>
  send("signIn", to, locale, `/sign-in/confirm?token=${token}`, await findId(db(), to));
