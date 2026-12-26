import { expect, test } from "@playwright/test";

import en from "../languages/en.json" with { type: "json" };
import fr from "../languages/fr.json" with { type: "json" };

// Reaches the server under a name that isn't this machine's, as visitors to the hosted site do.
test.use({
  baseURL: "http://echidna.test:3100",
  launchOptions: { args: ["--host-resolver-rules=MAP echidna.test 127.0.0.1"] },
});

test("the hosted studio has the library but no assistant tab", async ({ page, request }) => {
  await page.goto("/en/studio");
  await expect(page.getByRole("complementary", { name: en.Studio.library.title })).toBeVisible();
  await expect(page.getByRole("tab", { name: en.Studio.sidebar.assistant })).toHaveCount(0);

  const reply = await request.post("http://127.0.0.1:3100/api/v1/assistant", {
    headers: { host: "echidna.test" },
    data: {},
  });
  expect(reply.status()).toBe(404);
});

test("on a phone, the library sheet lists parts to add", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/studio");
  await page
    .getByRole("navigation", { name: en.Studio.panels })
    .getByRole("button", { name: en.Studio.library.title })
    .click();
  await expect(
    page.getByRole("button", { name: new RegExp(en.Parts["raspberry-pi-5"].name) }),
  ).toBeVisible();
});

test("this machine's studio has the assistant tab", async ({ page }) => {
  await page.goto("http://localhost:3100/en/studio");
  await expect(page.getByRole("tab", { name: en.Studio.sidebar.assistant })).toBeVisible();
});

test("the home page offers only what the studio has", async ({ page }) => {
  await page.goto("/en");
  const build = page.locator("#build");
  await expect(build.getByRole("heading", { level: 3 })).toHaveCount(6);
  await expect(page.locator("main")).not.toContainText(/phone|laptop|drone|wearable/i);
});

test("an unknown address gets the localised not-found page", async ({ page }) => {
  const reply = await page.goto("/fr/nowhere/at-all");
  expect(reply?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: fr.Errors.notFound.title })).toBeVisible();
  await page.getByRole("link", { name: fr.Errors.notFound.home }).click();
  await expect(page).toHaveURL(/\/fr$/);
});

test("the section links stick to the top and mark the section being read", async ({ page }) => {
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: en.Home.sections.label });
  await nav.getByRole("link", { name: en.Home.sections.build }).click();
  await expect(nav.getByRole("link", { name: en.Home.sections.build })).toHaveAttribute(
    "aria-current",
    "location",
  );
  // The bar stays at the top of the screen, and the section starts right under it.
  await expect.poll(async () => Math.round((await nav.boundingBox())?.y ?? -1)).toBeLessThan(3);
  const underBar = () =>
    page.locator("#build").evaluate((el) => Math.abs(el.getBoundingClientRect().top - 49) <= 3);
  await expect.poll(underBar).toBe(true);
});
