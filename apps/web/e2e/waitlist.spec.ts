import { expect, type Page, test } from "@playwright/test";
import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

import en from "../languages/en.json" with { type: "json" };
import fr from "../languages/fr.json" with { type: "json" };
import { totpCode, totpStep } from "../lib/server/totp";
import { GATED } from "./gated";

type Mail = { to: string; subject: string; text: string };

const { ADMIN_EMAIL, APP_URL, DATABASE_URL, MAIL_DIR } = GATED.env;
const PERSON = "maker@example.com";

test.use({ baseURL: APP_URL });
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const db = new pg.Client({ connectionString: DATABASE_URL });
  await db.connect();
  await db.query(
    `truncate waitlist, admin_log, admin_totp, admin_unlock, rate_limit, verification, "user" cascade`,
  );
  await db.end();
  await rm(MAIL_DIR, { recursive: true, force: true });
});

const mails = async (to: string): Promise<Mail[]> => {
  const files = await readdir(MAIL_DIR).catch(() => []);
  const all = await Promise.all(
    files
      .sort()
      .map(async (f) => JSON.parse(await readFile(path.join(MAIL_DIR, f), "utf8")) as Mail),
  );
  return all.filter((m) => m.to === to);
};

/** The link after a label in the newest email with a subject, once it has arrived. */
const mailedLink = async (to: string, subject: string, label: string): Promise<string> => {
  const newest = async () => (await mails(to)).filter((m) => m.subject === subject).at(-1);
  await expect.poll(async () => Boolean(await newest())).toBe(true);
  const line = (await newest())!.text.split("\n").find((l) => l.startsWith(`${label}: `));
  return line!.slice(label.length + 2);
};

const signIn = async (page: Page, email: string) => {
  await page.goto("/en/sign-in");
  await page.getByLabel(en.Waitlist.email).fill(email);
  await page.getByRole("button", { name: en.SignIn.submit }).click();
  await expect(page.getByRole("status")).toContainText(en.SignIn.sentTitle);
  const { subject, button } = en.Emails.signIn;
  await page.goto(await mailedLink(email, subject, button));
  await page.getByRole("button", { name: en.SignIn.confirmButton }).click();
  await expect(page).toHaveURL(`${APP_URL}/en/studio`);
};

test("a stranger reaches neither the studio nor the back office", async ({ page, request }) => {
  await page.goto("/fr/studio");
  await expect(page).toHaveURL(`${APP_URL}/fr/waitlist`);
  await expect(page.getByRole("heading", { name: fr.Waitlist.title })).toBeVisible();
  await page.goto("/en/admin");
  await expect(page.getByRole("heading", { name: en.Errors.notFound.title })).toBeVisible();
  expect((await request.get("/api/v1/admin/waitlist")).status()).toBe(404);
  // Better Auth's own endpoints stay shut, or they would go round the invitation and rate limits.
  expect(
    (await request.post("/api/auth/sign-in/magic-link", { data: { email: PERSON } })).status(),
  ).toBe(404);
  expect((await request.get("/api/auth/get-session")).status()).toBe(404);
});

test("someone joins, is approved, signs in, loses access and deletes their data", async ({
  browser,
  page,
}) => {
  test.setTimeout(90_000);
  // Joining, in French, and confirming.
  await page.goto("/fr/waitlist");
  await page.getByLabel(fr.Waitlist.email).fill("Maker@Example.com");
  await page.getByLabel(fr.Waitlist.note).fill("Une station météo");
  await page.getByRole("button", { name: fr.Waitlist.submit }).click();
  await expect(page.getByRole("status")).toContainText(fr.Waitlist.sentTitle);
  const { subject, button } = fr.Emails.confirm;
  await page.goto(await mailedLink(PERSON, subject, button));
  await page.getByRole("button", { name: fr.Waitlist.confirm.button }).click();
  await expect(page.getByRole("status")).toContainText(fr.Waitlist.confirm.done);

  // Waiting isn't being invited: asking to sign in looks the same but sends nothing.
  await page.goto("/en/sign-in");
  await page.getByLabel(en.Waitlist.email).fill(PERSON);
  await page.getByRole("button", { name: en.SignIn.submit }).click();
  await expect(page.getByRole("status")).toContainText(en.SignIn.sentTitle);

  // The admin signs in, and the back office still wants a code.
  const admin = await (await browser.newContext({ baseURL: APP_URL })).newPage();
  await signIn(admin, ADMIN_EMAIL);
  expect((await mails(PERSON)).length).toBe(1);
  await admin.goto("/en/admin");
  await expect(
    admin.getByRole("img", { name: "QR code for your authenticator app" }),
  ).toBeVisible();
  const key = (await admin.getByTestId("totp-key").innerText()).trim();
  expect((await admin.request.get("/api/v1/admin/waitlist")).status()).toBe(404);
  const code = admin.getByLabel("Six-digit code");
  const right = totpCode(key, totpStep(Date.now()));
  await code.fill(right === "000000" ? "111111" : "000000");
  await admin.getByRole("button", { name: "Open the back office" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "didn't work" })).toBeVisible();
  await code.fill(totpCode(key, totpStep(Date.now())));
  await admin.getByRole("button", { name: "Open the back office" }).click();

  // Approving sends the invitation, in the person's language.
  const row = admin.getByRole("row").filter({ hasText: PERSON });
  await expect(row).toContainText("Une station météo");
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row).toContainText("Approved");
  expect(await mailedLink(PERSON, fr.Emails.invite.subject, fr.Emails.invite.button)).toBe(
    `${APP_URL}/fr/sign-in`,
  );
  const csv = await admin.request.get("/api/v1/admin/waitlist");
  expect(await csv.text()).toContain(PERSON);

  // Someone added by hand skips the waitlist and is invited in the language chosen for them.
  await admin.getByRole("link", { name: "Users" }).click();
  await expect(admin.getByRole("heading", { name: "Users" })).toBeVisible();
  await expect(admin.getByRole("row").filter({ hasText: PERSON })).toContainText("Not yet");
  const addSomeone = async () => {
    await admin.getByRole("textbox", { name: "Email", exact: true }).fill("Friend@Example.com");
    await admin.getByRole("combobox", { name: "Language" }).click();
    await admin.getByRole("option", { name: "Français" }).click();
    await admin.getByRole("button", { name: "Add user" }).click();
  };
  await addSomeone();
  await expect(admin.getByRole("status")).toContainText("Added friend@example.com and emailed");
  const friend = admin.getByRole("row").filter({ hasText: "friend@example.com" });
  await expect(friend).toContainText("fr");
  expect(
    await mailedLink("friend@example.com", fr.Emails.invite.subject, fr.Emails.invite.button),
  ).toBe(`${APP_URL}/fr/sign-in`);
  await addSomeone();
  await expect(admin.getByRole("alert").filter({ hasText: "already has access" })).toBeVisible();
  await friend.getByRole("button", { name: "Delete" }).click();
  await friend.getByRole("button", { name: "Really delete?" }).click();
  await expect(friend).toHaveCount(0);
  await admin.getByRole("link", { name: "Activity" }).click();
  await expect(admin.getByRole("listitem").filter({ hasText: `approved ${PERSON}` })).toBeVisible();
  await expect(admin.getByRole("main")).not.toContainText("friend@example.com");
  await admin.getByRole("link", { name: "Waitlist" }).click();
  await expect(row).toBeVisible();

  // They sign in to the studio, but the back office doesn't exist for them, and their link is used up.
  const person = await (await browser.newContext({ baseURL: APP_URL })).newPage();
  await signIn(person, PERSON);
  await expect(person.getByRole("button", { name: en.Studio.signOut })).toBeVisible();
  for (const address of ["/en/admin", "/en/admin/users", "/en/admin/activity"]) {
    await person.goto(address);
    await expect(person.getByRole("heading", { name: en.Errors.notFound.title })).toBeVisible();
  }
  await page.goto(await mailedLink(PERSON, en.Emails.signIn.subject, en.Emails.signIn.button));
  await page.getByRole("button", { name: en.SignIn.confirmButton }).click();
  await expect(page.getByText(en.SignIn.expired)).toBeVisible();

  // Taking access back works on their next page.
  await row.getByRole("button", { name: "Revoke access" }).click();
  await row.getByRole("button", { name: "Really revoke?" }).click();
  await expect(row).toContainText("Declined");
  await person.goto("/en/studio");
  await expect(person).toHaveURL(`${APP_URL}/en/waitlist`);

  // The link in any of their emails deletes everything.
  await page.goto(await mailedLink(PERSON, subject, fr.Emails.leave));
  await page.getByRole("button", { name: fr.Waitlist.leave.button }).click();
  await expect(page.getByRole("status")).toContainText(fr.Waitlist.leave.done);
  await admin.reload();
  await expect(admin.getByText("Nobody here.")).toBeVisible();
  await expect(admin.locator("main, body").first()).not.toContainText(PERSON);

  // Signing out closes the back office too.
  await admin.getByRole("button", { name: en.Studio.signOut }).click();
  await expect(admin).toHaveURL(/\/en$/);
  await admin.goto("/en/admin");
  await expect(admin.getByRole("heading", { name: en.Errors.notFound.title })).toBeVisible();
});

test("the form refuses what isn't an address, bots, and too many tries", async ({ request }) => {
  const post = (data: object) => request.post("/api/v1/waitlist", { data });
  expect((await post({ email: "nope" })).status()).toBe(400);
  expect((await post({ email: "bot@example.com", website: "x" })).status()).toBe(202);
  let last = 0;
  for (let i = 0; i < 12; i++) last = (await post({ email: `p${i}@example.com` })).status();
  expect(last).toBe(429);
  await expect.poll(async () => (await mails("p0@example.com")).length).toBe(1);
  expect(await mails("bot@example.com")).toEqual([]);
  expect(await mails("p11@example.com")).toEqual([]);
});
