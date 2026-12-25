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

test("the landing page shows the demo's applications", async ({ page }) => {
  await page.goto("/?demo=ended");
  await expect(page.getByRole("status")).toContainText("has ended");
  await expect(
    page
      .getByRole("region", { name: "A sample job search" })
      .getByRole("listitem")
      .filter({ hasText: "Stripe" }),
  ).toContainText("Offer");
  await expectAccessible(page);
  await expectFitsPhone(page);
});
