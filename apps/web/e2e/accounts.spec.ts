import { type Browser, expect, type Page, test } from "@playwright/test";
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
    `truncate member, admin_log, admin_totp, admin_unlock, rate_limit, verification, "user" cascade`,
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

/** Asks for a link in one language and follows it. */
const signIn = async (page: Page, email: string, locale: "en" | "fr" = "en") => {
  const { SignIn, Emails } = locale === "fr" ? fr : en;
  const links = async () =>
    (await mails(email.toLowerCase())).filter((m) => m.subject === Emails.signIn.subject).length;
  const before = await links();
  await page.goto(`/${locale}/sign-in`);
  await page.getByLabel(SignIn.email).fill(email);
  await page.getByRole("button", { name: SignIn.submit }).click();
  await expect(page.getByRole("status")).toContainText(SignIn.sentTitle);
  await expect.poll(links).toBeGreaterThan(before);
  await page.goto(
    await mailedLink(email.toLowerCase(), Emails.signIn.subject, Emails.signIn.button),
  );
  await page.getByRole("button", { name: SignIn.confirmButton }).click();
  await expect(page).toHaveURL(`${APP_URL}/${locale}/studio`);
};

const newPage = async (browser: Browser) => {
  const page = await (await browser.newContext({ baseURL: APP_URL })).newPage();
  await page.addInitScript(() => {
    window.__echidna = { ...window.__echidna, skip3d: true };
  });
  return page;
};

/** The button of a part in the schematic. */
const part = (page: Page, id: string) =>
  page.getByRole("button", {
    name: new RegExp(`^${en.Studio.schematic.partLabel.split("{name}")[0]!.replace("{id}", id)}`),
  });

const saved = (page: Page) =>
  expect(page.getByTestId("sync-status")).toHaveText(en.Studio.sync.saved, { timeout: 15_000 });

const setResistance = async (page: Page, value: string) => {
  await part(page, "R1").click();
  const field = page.locator('input[name="resistance"]');
  await field.fill(value);
  await field.press("Enter");
};

const resistance = async (page: Page) => {
  await part(page, "R1").click();
  return page.locator('input[name="resistance"]').inputValue();
};

test("a stranger is asked to sign up, and old addresses still lead somewhere", async ({
  page,
  request,
}) => {
  await page.goto("/fr/studio");
  await expect(page).toHaveURL(`${APP_URL}/fr/sign-in`);
  await expect(page.getByRole("heading", { name: fr.SignIn.title })).toBeVisible();
  await page.goto("/fr/waitlist");
  await expect(page).toHaveURL(`${APP_URL}/fr/sign-in`);
  await page.goto("/en/waitlist/leave?id=x&signature=y");
  await expect(page).toHaveURL(`${APP_URL}/en/account/delete?id=x&signature=y`);
  await page.goto("/en/admin");
  await expect(page.getByRole("heading", { name: en.Errors.notFound.title })).toBeVisible();
  expect((await request.get("/api/v1/admin/users")).status()).toBe(404);
  expect((await request.get("/api/v1/project")).status()).toBe(401);
  expect((await request.put("/api/v1/project", { data: {} })).status()).toBe(401);
  // Better Auth's own endpoints stay shut, or they would go round the rate limits.
  expect(
    (await request.post("/api/auth/sign-in/magic-link", { data: { email: PERSON } })).status(),
  ).toBe(404);
  expect((await request.get("/api/auth/get-session")).status()).toBe(404);
});

test("someone signs up and finds their work again on another device", async ({ browser }) => {
  test.setTimeout(90_000);
  const laptop = await newPage(browser);
  await signIn(laptop, "Maker@Example.com");
  // Shown once the page is live; a click before that is lost.
  await saved(laptop);
  await laptop.getByRole("button", { name: en.Studio.schematic.openExample }).click();
  await setResistance(laptop, "330");
  await saved(laptop);

  const desktop = await newPage(browser);
  await signIn(desktop, PERSON);
  await saved(desktop);
  const kept = await resistance(desktop);
  expect(kept).toContain("330");

  // Closing the page straight after a change doesn't lose it.
  await setResistance(desktop, "470");
  await desktop.reload();
  await saved(desktop);
  expect(await resistance(desktop)).toContain("470");

  // The laptop still has the old copy open: changing it asks rather than overwriting the newer one.
  await setResistance(laptop, "560");
  const question = laptop.getByRole("alertdialog", { name: en.Studio.sync.conflict.title });
  await expect(question).toBeVisible();
  if (process.env.SHOTS) await laptop.screenshot({ path: `${process.env.SHOTS}/conflict.png` });
  await question.getByRole("button", { name: en.Studio.sync.conflict.account }).click();
  await saved(laptop);
  expect(await resistance(laptop)).toContain("470");
  if (process.env.SHOTS) await laptop.screenshot({ path: `${process.env.SHOTS}/saved.png` });

  // Signing out leaves nothing behind for whoever uses the device next.
  await laptop.getByRole("button", { name: en.Studio.signOut }).click();
  await expect(laptop).toHaveURL(/\/en$/);
  expect(await laptop.evaluate(() => localStorage.getItem("echidna-project"))).toBeNull();
  await signIn(laptop, "next@example.com", "fr");
  await expect(laptop.getByRole("button", { name: fr.Studio.schematic.openExample })).toBeVisible();
});

test("the admin sees, blocks, adds and deletes people", async ({ browser, page }) => {
  test.setTimeout(90_000);
  const admin = await newPage(browser);
  await signIn(admin, ADMIN_EMAIL);
  await admin.goto("/en/admin");
  await expect(
    admin.getByRole("img", { name: "QR code for your authenticator app" }),
  ).toBeVisible();
  const key = (await admin.getByTestId("totp-key").innerText()).trim();
  expect((await admin.request.get("/api/v1/admin/users")).status()).toBe(404);
  const code = admin.getByLabel("Six-digit code");
  const right = totpCode(key, totpStep(Date.now()));
  await code.fill(right === "000000" ? "111111" : "000000");
  await admin.getByRole("button", { name: "Open the back office" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "didn't work" })).toBeVisible();
  await code.fill(totpCode(key, totpStep(Date.now())));
  await admin.getByRole("button", { name: "Open the back office" }).click();

  // People who signed up themselves are there, in the language they did it in; the admin isn't.
  const row = (email: string) => admin.getByRole("row").filter({ hasText: email });
  await expect(row(PERSON)).toContainText("· en");
  await expect(row(PERSON)).not.toContainText("Not yet");
  await expect(row("next@example.com")).toContainText("· fr");
  await expect(row(ADMIN_EMAIL)).toHaveCount(0);
  expect(await (await admin.request.get("/api/v1/admin/users")).text()).toContain(PERSON);
  if (process.env.SHOTS) await admin.screenshot({ path: `${process.env.SHOTS}/admin.png` });

  // Someone added by hand is invited in the language chosen for them.
  const friend = "friend@example.com";
  const addSomeone = async () => {
    await admin.getByRole("textbox", { name: "Email", exact: true }).fill("Friend@Example.com");
    await admin.getByRole("combobox", { name: "Language" }).click();
    await admin.getByRole("option", { name: "Français" }).click();
    await admin.getByRole("button", { name: "Add user" }).click();
  };
  await addSomeone();
  await expect(admin.getByRole("status")).toContainText(`Added ${friend} and emailed`);
  await expect(row(friend)).toContainText("Not yet");
  expect(await mailedLink(friend, fr.Emails.invite.subject, fr.Emails.invite.button)).toBe(
    `${APP_URL}/fr/sign-in`,
  );
  await addSomeone();
  await expect(admin.getByRole("alert").filter({ hasText: "already has access" })).toBeVisible();
  await row(friend).getByRole("button", { name: "Delete" }).click();
  await row(friend).getByRole("button", { name: "Really delete?" }).click();
  await expect(row(friend)).toHaveCount(0);

  // The back office doesn't exist for anyone else, and a used link is refused.
  const person = await newPage(browser);
  await signIn(person, PERSON);
  for (const address of ["/en/admin", "/en/admin/activity"]) {
    await person.goto(address);
    await expect(person.getByRole("heading", { name: en.Errors.notFound.title })).toBeVisible();
  }
  await page.goto(await mailedLink(PERSON, en.Emails.signIn.subject, en.Emails.signIn.button));
  await page.getByRole("button", { name: en.SignIn.confirmButton }).click();
  await expect(page.getByText(en.SignIn.expired)).toBeVisible();

  // Blocking works on their next page, and asking for a link looks the same but sends nothing.
  await row(PERSON).getByRole("button", { name: "Block" }).click();
  await row(PERSON).getByRole("button", { name: "Really block?" }).click();
  await expect(row(PERSON)).toContainText("Blocked");
  await person.goto("/en/studio");
  await expect(person).toHaveURL(`${APP_URL}/en/sign-in`);
  const before = (await mails(PERSON)).length;
  await person.getByLabel(en.SignIn.email).fill(PERSON);
  await person.getByRole("button", { name: en.SignIn.submit }).click();
  await expect(person.getByRole("status")).toContainText(en.SignIn.sentTitle);
  await row(PERSON).getByRole("button", { name: "Unblock" }).click();
  await expect(row(PERSON)).not.toContainText("Blocked");
  expect((await mails(PERSON)).length).toBe(before);
  await admin.getByRole("link", { name: "Activity" }).click();
  await expect(
    admin.getByRole("listitem").filter({ hasText: `${ADMIN_EMAIL} blocked ${PERSON}` }),
  ).toBeVisible();
  await expect(admin.getByRole("main")).not.toContainText(friend);

  // The link in any of their emails deletes everything.
  await page.goto(await mailedLink(PERSON, en.Emails.signIn.subject, en.Emails.delete));
  await page.getByRole("button", { name: en.DeleteData.button }).click();
  await expect(page.getByRole("status")).toContainText(en.DeleteData.done);
  await admin.getByRole("link", { name: "Users" }).click();
  await expect(row("next@example.com")).toBeVisible();
  await expect(row(PERSON)).toHaveCount(0);

  // Signing out closes the back office too.
  await admin.getByRole("button", { name: en.Studio.signOut }).click();
  await expect(admin).toHaveURL(/\/en$/);
  await admin.goto("/en/admin");
  await expect(admin.getByRole("heading", { name: en.Errors.notFound.title })).toBeVisible();
});

test("the form refuses what isn't an address, bots, and too many tries", async ({ request }) => {
  // An address of its own, so the tests before don't count towards its limit.
  const headers = { "x-forwarded-for": "203.0.113.7" };
  const post = (data: object) => request.post("/api/v1/sign-in", { data, headers });
  expect((await post({ email: "nope" })).status()).toBe(400);
  expect((await post({ email: "bot@example.com", website: "x" })).status()).toBe(202);
  let last = 0;
  // One inbox, which stops getting emails well before the sender is refused.
  for (let i = 0; i < 42; i++) last = (await post({ email: "p@example.com" })).status();
  expect(last).toBe(429);
  await expect.poll(async () => (await mails("p@example.com")).length).toBe(3);
  expect(await mails("bot@example.com")).toEqual([]);
});
