import { expect, test } from "@playwright/test";

import en from "../languages/en.json" with { type: "json" };

const s = en.Studio;
const buzzer = s.inspector.buzzer;

test("the alarm clock is silent until the time it is set for", async ({ page }) => {
  await page.addInitScript(() => {
    window.__echidna = { ...window.__echidna, skip3d: true };
    // Counts tones as they start, as a test can't listen.
    const heard = { tones: 0 };
    Object.assign(window, { heard });
    const start = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (target, ...rest) {
      if (target > 0) heard.tones++;
      return start.call(this, target, ...rest);
    };
  });
  await page.clock.install({ time: new Date(2026, 0, 5, 6, 0) });
  await page.goto("/en/studio");
  await page.getByRole("button", { name: en.Builds["pi-alarm-clock"].name }).first().click();
  const name = en.Parts["buzzer-module-active"].name;
  await page
    .getByRole("button", {
      name: s.schematic.partLabel.replace("{id}", "S2").replace("{name}", name),
    })
    .click();

  const tones = () =>
    page.evaluate(() => (window as unknown as { heard: { tones: number } }).heard.tones);
  const alarm = page.getByLabel(buzzer.alarm, { exact: true });
  await expect(alarm).toHaveValue("07:00");
  await expect(page.getByText(buzzer.waiting.replace("{time}", "07:00"))).toBeVisible();
  await alarm.fill("06:05");
  await expect(page.getByText(buzzer.waiting.replace("{time}", "06:05"))).toBeVisible();
  await alarm.scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/alarm.png` });

  // Jumps to each moment, then plays a few seconds of it.
  await page.clock.fastForward("04:30");
  await page.clock.runFor(3000);
  expect(await tones()).toBe(0);
  await page.clock.fastForward("00:35");
  await page.clock.runFor(3000);
  const beeping = page.getByText(/^Beeping at/);
  await expect(beeping).toBeVisible();
  expect(await tones()).toBeGreaterThan(0);
  await page.clock.fastForward("01:00");
  await page.clock.runFor(1000);
  await expect(beeping).toBeHidden();
  await page.getByRole("button", { name: buzzer.removeAlarm }).click();
  await expect(alarm).toHaveValue("");
  await expect(beeping).toBeVisible();
});
