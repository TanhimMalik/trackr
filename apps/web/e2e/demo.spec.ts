import { expect, test, type Page } from "@playwright/test";
import {
  endDemo,
  expectAccessible,
  expectFitsPhone,
  startDemo,
} from "./helpers";

// One demo workspace for the whole file: Supabase rate-limits anonymous
// sign-ins, and each test leaves the sample data in a known state for the
// next (they touch different applications).
test.describe.configure({ mode: "serial" });

let page: Page;

test.beforeAll(async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
  });
  page = await context.newPage();
  await startDemo(page);
});

test.afterAll(async () => {
  await endDemo(page);
  await page.context().close();
});

test("the demo opens on a populated overview", async () => {
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /^\d+ applications in play$/,
    }),
  ).toBeVisible();
  // What to do next comes first, including the email Callback asks about.
  await expect(page.getByRole("heading", { name: "Needs you" })).toBeVisible();
  await expect(page.getByText("1 item to review")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Notifications" }),
  ).toContainText("Stripe sent you an offer");
  await expectAccessible(page);
  await page.keyboard.press("Escape");
});

test("a follow-up is logged and undone from the overview", async () => {
  const needsYou = page.getByRole("region", { name: "Needs you" });
  const notion = needsYou.getByRole("button", {
    name: "Log follow-up with Notion",
  });
  await notion.click();
  await expect(notion).toBeHidden();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(notion).toBeVisible();
  await expectFitsPhone(page);
});

test("an assessment shows when it's due, and is dated and marked done", async () => {
  const needsYou = page.getByRole("region", { name: "Needs you" });
  await expect(
    needsYou.getByRole("listitem").filter({ hasText: "Dropbox" }),
  ).toContainText(/due in \d days/);
  await needsYou.getByRole("link", { name: "Dropbox" }).click();

  await page
    .getByRole("button", { name: "Change date for Dropbox’s assessment" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Assessment due date" });
  await expectAccessible(page);
  const inTenDays = await page.evaluate(() => {
    const date = new Date();
    date.setDate(date.getDate() + 10);
    return date.toLocaleDateString("en-CA");
  });
  await dialog.getByLabel("Due date").fill(inTenDays);
  await dialog.getByLabel("Time (optional)").fill("");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved the due date.")).toBeVisible();
  // Here, and on the overview behind it.
  await expect(page.getByText("due in 10 days")).toHaveCount(2);
  await expectFitsPhone(page);

  await page.goto("/overview");
  const done = needsYou.getByRole("button", {
    name: "Mark Dropbox’s assessment done",
  });
  await done.click();
  await expect(done).toBeHidden();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(done).toBeVisible();
  await expectFitsPhone(page);
});

test("the navigation shows what's waiting for review", async () => {
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Review 1 waiting" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Review" }),
  ).toBeVisible();
  await expect(page.getByText("Engineering roles at Brex")).toBeVisible();
  await expectAccessible(page);
  await expectFitsPhone(page);

  // Installed copies of the extension still open the old address.
  await page.goto("/activity?tab=review");
  await page.waitForURL("**/review");
});

test("the board shows every stage and opens an application", async () => {
  await page.goto("/applications");
  for (const stage of [
    "Saved",
    "Applied",
    "Assessment",
    "Interview",
    "Offer",
    "Closed",
  ]) {
    await expect(
      page.getByRole("region", { name: new RegExp(`^${stage},`) }),
    ).toBeVisible();
  }
  await expectAccessible(page);

  await page.getByRole("link", { name: "Stripe" }).click();
  await expect(page.getByRole("heading", { name: "Stripe" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await expectAccessible(page);
});

test("the interview filter matches the board's interview column", async () => {
  await page.goto("/applications", { waitUntil: "networkidle" });
  const column = page.getByRole("region", { name: /^Interview, / });
  const onBoard = (await column.getAttribute("aria-label"))!;
  await page.getByRole("button", { name: /^Stage/ }).click();
  await page
    .getByRole("menuitemcheckbox", { name: /^Interview/ })
    .first()
    .click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: /Stage · Interview/ }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: onBoard })).toBeVisible();
});

test("an application can be moved with the keyboard", async () => {
  // Keyboard handlers only exist once the page has hydrated.
  await page.goto("/applications?q=coinbase", { waitUntil: "networkidle" });
  const announcer = page.locator('[id^="DndLiveRegion"]');
  await page.getByRole("button", { name: /^Move Coinbase/ }).focus();
  await page.keyboard.press("Space");
  await expect(announcer).toContainText("Coinbase is over Applied.");
  // The sensor listens for arrows a moment after the pickup; press again
  // only while the card hasn't moved, so it can never overshoot.
  await expect(async () => {
    if ((await announcer.textContent())?.includes("over Applied")) {
      await page.keyboard.press("ArrowRight");
    }
    await expect(announcer).toContainText("Coinbase is over Assessment.", {
      timeout: 500,
    });
  }).toPass({ timeout: 10_000 });
  await page.keyboard.press("Space");
  await expect(page.getByText("Coinbase moved to Assessment.")).toBeVisible();
  await expect(
    page.getByRole("region", { name: /^Assessment, 1/ }),
  ).toBeVisible();
});

test("the table sorts by its headings and opens from the row", async () => {
  await page.goto("/applications?view=table", { waitUntil: "networkidle" });
  const rows = page.getByRole("row").filter({ has: page.getByRole("cell") });
  await page.getByRole("link", { name: "Stage", exact: true }).click();
  await expect(rows.first()).toContainText("Stripe");
  await expect(
    page.getByRole("columnheader", { name: "Stage" }),
  ).toHaveAttribute("aria-sort", "other");
  await page.getByRole("link", { name: "Fit", exact: true }).click();
  await expect(rows.first()).toContainText("Supabase");
  await expectAccessible(page);
  await expectFitsPhone(page);

  // Anywhere on the row opens it, the line included.
  await rows.filter({ hasText: "Ramp" }).click({ position: { x: 600, y: 18 } });
  await expect(page.getByRole("heading", { name: "Ramp" })).toBeVisible();
});

test("several applications change stage together, and Undo covers them all", async () => {
  await page.goto("/applications?view=table&sort=company", {
    waitUntil: "networkidle",
  });
  const stage = (company: string, name: string) =>
    page.getByRole("button", { name: `${name}, change stage of ${company}` });
  await page.getByRole("checkbox", { name: /^Select Figma/ }).click();
  await page.getByRole("checkbox", { name: /^Select Shopify/ }).click();
  const bar = page.getByRole("region", { name: "Selected applications" });
  await expect(bar).toContainText("2 selected");
  await expectAccessible(page);
  await bar.getByRole("button", { name: "Change stage" }).click();
  await page.getByRole("menuitem", { name: "Withdrawn" }).click();
  await expect(
    page.getByText("Moved 2 applications to Withdrawn."),
  ).toBeVisible();
  await expect(bar).toBeHidden();
  await expect(stage("Figma", "Withdrawn")).toBeVisible();
  await expect(stage("Shopify", "Withdrawn")).toBeVisible();

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(stage("Figma", "Assessment")).toBeVisible();
  await expect(stage("Shopify", "Applied")).toBeVisible();
});

test("adding a job needs only a company and a role; notes are edited in place", async () => {
  await page.goto("/applications?view=table", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add application" }).click();
  const dialog = page.getByRole("dialog", { name: "Add application" });
  await expect(dialog.getByLabel("Salary from")).toBeHidden();
  await dialog.getByLabel("Company", { exact: true }).fill("Juniper Robotics");
  await dialog.getByLabel("Role").fill("Controls Engineer");
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Add application" }).click();
  await expect(page.getByText("Added Juniper Robotics.")).toBeVisible();

  await page.getByRole("link", { name: /^Juniper Robotics/ }).click();
  await page.getByRole("button", { name: "Add notes" }).click();
  await page.getByRole("textbox", { name: "Notes" }).fill("Ask about travel");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByText("Notes saved.")).toBeVisible();
  await expect(page.getByText("Ask about travel")).toBeVisible();

  await page.goto("/applications?view=table&q=juniper", {
    waitUntil: "networkidle",
  });
  await page.getByRole("checkbox", { name: "Select all" }).click();
  await page
    .getByRole("region", { name: "Selected applications" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("alertdialog", { name: "Delete this application?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Deleted 1 application.")).toBeVisible();
  await expect(page.getByText("No matching applications")).toBeVisible();
});

test("a delivered email moves its application forward", async () => {
  await page.goto("/integrations");
  await expectAccessible(page);
  const plaid = page
    .getByRole("listitem")
    .filter({ hasText: "Plaid Recruiting" });
  await plaid.getByRole("button", { name: "Deliver" }).click();
  await expect(
    page.getByText("Read it and updated the application."),
  ).toBeVisible();

  await page.goto("/applications?q=plaid");
  await expect(
    page.getByRole("region", { name: /^Interview, 1/ }),
  ).toBeVisible();
});

test("a simulated capture adds a new application", async () => {
  await page.goto("/integrations");
  const retool = page
    .getByRole("listitem")
    .filter({ hasText: "Track a new job from the popup" });
  await retool.getByRole("button", { name: "Simulate" }).click();
  await expect(
    page.getByText("Retool was added to your board as Applied."),
  ).toBeVisible();

  await page.goto("/applications?q=retool");
  await expect(page.getByRole("region", { name: /^Applied, 1/ })).toBeVisible();
});

test("tab triage saves the strong fits from a pretend window", async () => {
  await page.goto("/integrations", { waitUntil: "networkidle" });
  await expectFitsPhone(page);
  await page.getByRole("button", { name: /^Triage these 7 tabs/ }).click();
  await expect(page.getByText("Strong fit · 91")).toBeVisible();
  await expectAccessible(page);
  await expectFitsPhone(page);
  await page.getByRole("button", { name: "Save 2 to Callback" }).click();
  await expect(
    page.getByText("Saved 2 jobs to your board, already scored."),
  ).toBeVisible();

  await page.goto("/applications?q=northwind+pay");
  await expect(page.getByText("Fit 91")).toBeVisible();
});

test("saved jobs show how well they fit the sample resume", async () => {
  await page.goto("/applications?q=supabase");
  await expect(page.getByText("Fit 95")).toBeVisible();
  await page.getByRole("link", { name: "Supabase" }).click();
  await expect(page.getByRole("heading", { name: "Fit" })).toBeVisible();
  await expect(page.getByText("Strong fit · 95")).toBeVisible();
  await expect(
    page.getByText("“Strong TypeScript and SQL skills”"),
  ).toBeVisible();
  await expectAccessible(page);
});

test("activity reads as a log, filtered by who recorded it", async () => {
  await page.goto("/activity", { waitUntil: "networkidle" });
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  await expectAccessible(page);
  await expectFitsPhone(page);

  await page.getByRole("radio", { name: "By you" }).click();
  await page.waitForURL("**/activity?source=manual");
  await expect(rows.filter({ hasText: "Recorded by Callback" })).toHaveCount(0);
  await expect(rows.first()).toContainText("Added by you");
});

test("a possible duplicate is settled from Review", async () => {
  await page.goto("/integrations", { waitUntil: "networkidle" });
  await page
    .getByRole("listitem")
    .filter({ hasText: "Apply on Greenhouse to a similar role" })
    .getByRole("button", { name: "Simulate" })
    .click();
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page.waitForURL("**/review");
  const duplicate = page
    .getByRole("article")
    .filter({ hasText: "Is this the same application?" });
  await expectAccessible(page);
  await expectFitsPhone(page);
  await duplicate.getByRole("button", { name: "Keep both" }).click();
  await expect(page.getByText("Kept both applications.")).toBeVisible();
  await expect(duplicate).toBeHidden();
  // The keyboard carries on at the question that's left.
  await expect(
    page.getByRole("heading", { name: "Track this job?" }),
  ).toBeFocused();
});

test("settings are accessible, and email rules save beside Gmail", async () => {
  await page.goto("/settings");
  await expect(page.getByText("Junior full-stack engineer")).toBeVisible();
  await expectAccessible(page);
  await expectFitsPhone(page);

  await page.goto("/integrations");
  const auto = page.getByRole("switch", {
    name: "Update applications automatically",
  });
  await auto.click();
  await expect(
    page.getByText("Every update from email will wait for you to confirm it."),
  ).toBeVisible();
  await page.reload();
  await expect(auto).not.toBeChecked();
  await expect(
    page.getByRole("switch", { name: "Ask before less certain updates" }),
  ).toBeDisabled();
});

test("resumes are named in settings and set on applications", async () => {
  await page.goto("/settings", { waitUntil: "networkidle" });
  const row = (name: string) =>
    page.getByRole("row", { name: new RegExp(`^${name}`) });
  await expect(row("Full-stack")).toContainText("In use");
  await page.getByRole("button", { name: "Add resume" }).click();
  const adding = page.getByRole("dialog", { name: "Add resume" });
  await adding.getByLabel("Name").fill("backend");
  await adding.getByRole("button", { name: "Add resume" }).click();
  await expect(adding.getByText("Another resume has this name.")).toBeVisible();
  await adding.getByLabel("Name").fill("Cloud");
  await adding.getByRole("button", { name: "Add resume" }).click();
  await expect(page.getByText("Added Cloud.")).toBeVisible();
  await page.getByRole("button", { name: "Actions for Cloud" }).click();
  await page
    .getByRole("menuitem", { name: "Use for new applications" })
    .click();
  await expect(row("Cloud")).toContainText("In use");
  await expect(row("Full-stack")).not.toContainText("In use");
  await expectAccessible(page);
  await expectFitsPhone(page);

  // The one in use is already chosen for a new application.
  await page.goto("/applications?view=table&sort=company", {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Add application" }).click();
  const form = page.getByRole("dialog", { name: "Add application" });
  await expect(form.getByLabel("Resume")).toHaveText("Cloud");
  await form.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Saved" }).click();
  await expect(form.getByLabel("Resume")).toBeHidden();
  await form.getByRole("button", { name: "Cancel" }).click();

  // Shift-click takes every row in between.
  const boxes = page.getByRole("checkbox", { name: /^Select (?!all)/ });
  await boxes.nth(0).click();
  await boxes.nth(3).click({ modifiers: ["Shift"] });
  const bar = page.getByRole("region", { name: "Selected applications" });
  await expect(bar).toContainText("4 selected");
  const desktop = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 740 });
  for (const name of ["Change stage", "Set resume", "Delete", "Clear"]) {
    await expect(bar.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
  }
  await page.setViewportSize(desktop);
  await bar.getByRole("button", { name: "Set resume" }).click();
  await page.getByRole("menuitem", { name: "Cloud" }).click();
  await expect(
    page.getByText("Resume changed on 4 applications."),
  ).toBeVisible();
  await expect(bar).toBeHidden();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Undone.", { exact: true })).toBeVisible();

  await page.goto("/settings");
  await expect(row("Cloud").getByRole("cell").first()).toHaveText("0");
});

test("the demo button in a leftover tab opens the running demo", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL });
  const leftover = await context.newPage();
  await leftover.goto("/");
  const { cookies } = await page.context().storageState();
  await context.addCookies(cookies);
  await leftover
    .getByRole("button", { name: "Try the live demo" })
    .first()
    .click();
  await leftover.waitForURL("**/overview");
  // The same session, so no second demo was started.
  const session = (all: typeof cookies) =>
    all.filter(({ name }) => name.startsWith("sb-")).map((c) => c.value);
  expect(session(await context.cookies())).toEqual(session(cookies));
  await context.close();
});

test("a button pressed after signing out elsewhere leads to sign-in", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    storageState: await page.context().storageState(),
  });
  const stale = await context.newPage();
  await stale.goto("/overview");
  await context.clearCookies();
  await stale
    .getByRole("button", { name: "Log follow-up with Notion" })
    .click();
  await stale.waitForURL("**/login");
  await expect(stale.getByRole("button", { name: "Sign in" })).toBeVisible();
  await context.close();
});
