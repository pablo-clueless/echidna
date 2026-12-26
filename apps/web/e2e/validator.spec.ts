import { expect, test } from "@playwright/test";

import en from "../languages/en.json" with { type: "json" };

const s = en.Studio;

test("the validator opens over the 3D board without moving anything", async ({ page }) => {
  await page.addInitScript(() => {
    window.__echidna = { ...window.__echidna, skip3d: true };
  });
  await page.goto("/en/studio");
  await page.getByRole("button", { name: s.schematic.openExample }).click();
  const resistor = page.getByRole("button", {
    name: s.schematic.partLabel.replace("{id}", "R1").replace("{name}", en.Parts.resistor.name),
  });
  await resistor.click();
  const resistance = page.locator('input[name="resistance"]');
  const pane = page.getByRole("region", { name: s.viewport.label });
  const box = async () => (await pane.boundingBox())!;
  const before = await box();
  await resistance.fill("10");
  await resistance.press("Enter");

  // Neither the issues nor the sheet moves the board, and the sheet is as wide as it.
  const open = page.getByRole("button", { name: s.validator.expand });
  const sheet = page.getByRole("dialog", { name: s.validator.label });
  await open.click();
  await expect(sheet).toContainText("D1");
  await page.waitForTimeout(400);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sheet-wide.png` });
  expect(await box()).toEqual(before);
  const wide = (await sheet.boundingBox())!;
  expect([wide.x, wide.width]).toEqual([before.x, before.width]);

  // The rest of the studio works beside it, and fixing the circuit clears it.
  await sheet.getByRole("button", { name: /D1/ }).first().click();
  await expect(resistance).toBeHidden();
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: s.validator.close }).click();
  await expect(sheet).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await resistor.click();
  await resistance.fill("330");
  await resistance.press("Enter");
  await expect(sheet).toBeHidden();
  expect(await box()).toEqual(before);
  await resistance.fill("10");
  await resistance.press("Enter");

  await page.setViewportSize({ width: 375, height: 700 });
  await open.click();
  await expect(sheet).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(400);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sheet-phone.png` });
  expect(await sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  await sheet.getByRole("button", { name: /D1/ }).first().click();
  await expect(sheet).toBeHidden();
});
