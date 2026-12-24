import { expect, test } from "@playwright/test";
import { expectAccessible, expectFitsPhone } from "./helpers";

for (const path of ["/", "/login", "/signup"]) {
  test(`${path} is accessible and fits a phone`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    await expectAccessible(page);
    await expectFitsPhone(page);
  });
}
