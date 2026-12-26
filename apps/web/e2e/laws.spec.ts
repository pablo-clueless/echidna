import { expect, test } from "@playwright/test";

import en from "../languages/en.json" with { type: "json" };
import fr from "../languages/fr.json" with { type: "json" };

const locales = [
  { locale: "en", messages: en },
  { locale: "fr", messages: fr },
] as const;

/** Tells the studio not to load the 3D board; see acceptance.spec.ts. */
const skipViewport = () => {
  window.__echidna = { ...window.__echidna, skip3d: true };
};

for (const { locale, messages } of locales) {
  const s = messages.Studio;
  const laws = s.inspector.laws;

  test.describe(`circuit laws (${locale})`, () => {
    test.beforeEach(async ({ page }) => {
      if (!process.env.E2E_GPU) await page.addInitScript(skipViewport);
      await page.goto(`/${locale}/studio`);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
    });

    test("a selected resistor shows Ohm's law, the power law, KCL and KVL with its own numbers", async ({
      page,
    }) => {
      await page.getByRole("button", { name: s.schematic.openExample }).click();
      await page
        .getByRole("button", {
          name: s.schematic.partLabel
            .replace("{id}", "R1")
            .replace("{name}", messages.Parts.resistor.name),
        })
        .click();

      const inspector = page.getByRole("region", { name: s.inspector.title });
      await expect(inspector).toContainText(laws.title);
      await expect(inspector).toContainText(laws.ohm.name);
      await expect(inspector).toContainText("V = I × R");
      // The example's resistor is 150 Ω, whatever the locale's decimal separator.
      await expect(inspector).toContainText("× 150 Ω");
      await expect(inspector).toContainText(laws.power.name);
      await expect(inspector).toContainText(laws.kcl.name);
      await expect(inspector).toContainText(laws.kcl.into.replace("{part}", "U1"));
      await expect(inspector).toContainText(laws.kcl.out.replace("{part}", "D1"));
      await expect(inspector).toContainText(laws.kvl.name);
      await expect(inspector).toContainText("ΣV = 0");
    });
  });
}
