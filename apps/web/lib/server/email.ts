import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

import { SITE_NAME } from "@/lib/site";

export type Email = { to: string; subject: string; text: string; html: string };

/** Reads a sender written as `hello@example.com` or `Echidna <hello@example.com>`. */
const parseSender = (from: string): { name: string; email: string } => {
  const [, name, email] = /^(.*)<([^<>]+)>$/.exec(from) ?? [];
  return { name: name?.trim() || SITE_NAME, email: (email ?? from).trim() };
};

/**
 * Sends an email through Brevo. Away from a hosted deployment, and without a key, it is printed instead, or saved to the
 * `MAIL_DIR` folder for the browser tests.
 * @param email - The message.
 * @throws When it could not be handed over for sending.
 */
export const sendEmail = async (email: Email): Promise<void> => {
  const key = process.env.BREVO_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!process.env.VERCEL && process.env.MAIL_DIR) {
    await mkdir(process.env.MAIL_DIR, { recursive: true });
    const file = path.join(process.env.MAIL_DIR, `${Date.now()}-${randomUUID()}.json`);
    await writeFile(file, JSON.stringify(email));
    return;
  }
  if (!key || !from) {
    if (process.env.VERCEL) throw new Error("BREVO_API_KEY and EMAIL_FROM are not set.");
    console.info(`\n--- Email to ${email.to}: ${email.subject}\n${email.text}\n---\n`);
    return;
  }
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: parseSender(from),
      to: [{ email: email.to }],
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    // Brevo says why in the body, such as a sender it hasn't verified or an IP address it blocks.
    const reason = (await response.text().catch(() => "")).slice(0, 300);
    throw new Error(`Brevo refused the email: ${response.status} ${reason}`);
  }
};
