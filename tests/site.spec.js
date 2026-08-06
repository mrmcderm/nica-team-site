const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#content-status")).toBeHidden();
});

test("renders content-driven page in the intended section order", async ({ page }) => {
  await expect(page).toHaveTitle("Prairie Ridge Youth Cycling");
  await expect(page.locator("#hero-title")).toHaveText("Ride Together. Grow Together.");
  await expect(page.locator("#description-content")).toContainText(
    "Prairie Ridge Youth Cycling gives student-athletes"
  );
  await expect(page.locator(".carousel__slide")).toHaveCount(3);
  await expect(page.locator("#carousel-empty")).toBeHidden();
  await expect(page.locator("#carousel-controls")).toBeVisible();

  const sectionHeadings = await page
    .locator("#description-heading, #locations-label, #calendar-label, #gallery-heading")
    .allTextContents();
  expect(sectionHeadings).toEqual([
    "About the Team",
    "Practice Locations",
    "Team Calendar",
    "Team Gallery"
  ]);
  await expect(page.locator("#locations-accordion")).not.toHaveAttribute("open", "");
  await expect(page.locator("#calendar-accordion")).not.toHaveAttribute("open", "");
});

test("renders responsive locations and external map links", async ({ page }) => {
  await page.locator("#locations-accordion summary").click();
  await expect(page.locator(".location-card")).toHaveCount(2);
  await expect(page.getByRole("link", { name: /Open in maps/ })).toHaveCount(2);

  const layout = await page.locator(".section--locations .section__inner").evaluate((element) => {
    return {
      columns: getComputedStyle(element.querySelector("#location-grid")).gridTemplateColumns.split(" ").length,
      width: element.getBoundingClientRect().width
    };
  });
  const viewport = page.viewportSize();
  expect(layout.columns).toBe(viewport.width >= 672 ? 2 : 1);
  expect(layout.width).toBeCloseTo(viewport.width * 0.9, 0);
});

test("shows the correct responsive calendar view and event details", async ({ page }) => {
  await page.locator("#calendar-accordion summary").click();
  const viewport = page.viewportSize();
  const portraitPhone = viewport.width < 700 && viewport.height > viewport.width;

  await expect(page.locator(portraitPhone ? ".fc-listMonth-view" : ".fc-dayGridMonth-view")).toBeVisible();
  await expect(page.locator(".calendar__legend-item")).toHaveCount(4);
  await expect(page.locator("#calendar-timezone")).toContainText("Central Time");

  const notedEvent = page.locator(".fc-event").filter({ hasText: "*" }).first();
  await expect(notedEvent).toBeVisible();
  await notedEvent.click();
  await expect(page.locator("#event-dialog")).toBeVisible();
  await expect(page.locator("#event-dialog-body")).toContainText("Notes");
  await page.getByRole("button", { name: "Close event details" }).click();
  await expect(page.locator("#event-dialog")).toBeHidden();
});

test("expands recurring field practices and excludes cancellations", async ({ page }) => {
  await page.locator("#calendar-accordion summary").click();
  await expect(page.locator(".fc-event").filter({ hasText: "Field Practice" })).not.toHaveCount(0);

  await page.getByRole("button", { name: "Next month" }).click();
  await page.locator(".fc-dayGridMonth-button").click();
  const septemberPractices = page.locator(
    ".fc-day[data-date^='2026-09'] .fc-event"
  ).filter({ hasText: "Field Practice" });
  await expect(septemberPractices).toHaveCount(4);
  await expect(
    page.locator(".fc-day[data-date='2026-09-08'] .fc-event").filter({ hasText: "Field Practice" })
  ).toHaveCount(0);
});

test("supports manual carousel navigation", async ({ page }) => {
  const firstDot = page.locator(".carousel__dot").nth(0);
  const secondDot = page.locator(".carousel__dot").nth(1);
  await expect(firstDot).toHaveAttribute("aria-current", "true");

  await page.getByRole("button", { name: "Next image" }).click();
  await expect(secondDot).toHaveAttribute("aria-current", "true");

  await page.getByRole("button", { name: "Previous image" }).click();
  await expect(firstDot).toHaveAttribute("aria-current", "true");
});

test("automatically rotates the gallery while it is visible", async ({ page }) => {
  await page.locator("#carousel").scrollIntoViewIfNeeded();
  await page.locator("#carousel-viewport").hover();
  await expect(page.locator(".carousel__dot").nth(0)).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".carousel__dot").nth(1)).toHaveAttribute("aria-current", "true", {
    timeout: 5_000
  });
});

test("meets automated accessibility checks", async ({ page }) => {
  await page.locator("#locations-accordion summary").click();
  await page.locator("#calendar-accordion summary").click();

  const results = await new AxeBuilder({ page })
    .disableRules(["color-contrast"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("shows a friendly error when content cannot load", async ({ page }) => {
  await page.route("**/content.md?*", (route) => route.abort());
  await page.reload();
  await expect(page.locator("#content-status")).toContainText(
    "Team information is temporarily unavailable"
  );
});
