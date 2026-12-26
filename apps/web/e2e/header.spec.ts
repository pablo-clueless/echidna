import { expect, test } from "@playwright/test";

import en from "../languages/en.json" with { type: "json" };
import { routing } from "../i18n/routing";
import { AUTHOR } from "../lib/site";

test("the home page's one button opens the studio, and fits a small phone in every language", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of routing.locales) {
    await page.goto(`/${locale}`, { waitUntil: "domcontentloaded" });
    await expect(page.locator("header a[href$='/studio']")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), locale).toBe(320);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/h-${locale}.png` });
  }
  await page.goto("/en");
  const credit = page.getByRole("contentinfo").getByRole("link", { name: AUTHOR.name });
  await expect(credit).toHaveAttribute("href", AUTHOR.url);
  await credit.scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/footer.png` });
  await page.getByRole("banner").getByRole("link", { name: en.Home.openStudio }).click();
  await expect(page).toHaveURL(/\/en\/studio$/, { timeout: 15_000 });
});
