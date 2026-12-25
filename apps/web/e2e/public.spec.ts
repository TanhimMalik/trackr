import { expect, test } from "@playwright/test";
import { expectAccessible, expectFitsPhone } from "./helpers";

for (const path of ["/", "/login", "/signup", "/forgot-password", "/privacy"]) {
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

test("a reset link can be requested from sign-in", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Reset it" }).click();
  const send = page.getByRole("button", { name: "Send reset link" });
  await send.click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();

  // A reserved address with no account, so nothing is ever sent.
  await page.getByLabel("Email").fill("nobody@example.com");
  await send.click();
  await expect(page.getByRole("status")).toContainText(
    "If nobody@example.com has an account",
  );
  await expectAccessible(page);
  await expectFitsPhone(page);
});

test("the old address sends pages to the new one, but still serves the API", async ({
  request,
}) => {
  const open = (path: string) =>
    request.get(path, {
      headers: { host: "trackr-coral-gamma.vercel.app" },
      maxRedirects: 0,
    });
  for (const path of ["/", "/demo", "/applications/123?tab=a"]) {
    const response = await open(path);
    expect(response.status(), path).toBe(308);
    expect(response.headers().location).toBe(
      `https://trycallback.vercel.app${path}`,
    );
  }
  expect((await open("/api/extension/me")).status()).toBe(401);
});
