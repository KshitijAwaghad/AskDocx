import { expect, test } from "@playwright/test";

test.describe("AskDocx landing page & auth protection", () => {
  test("hero demo highlights passage, draws SVG connector, previews evidence, and refuses unanswerable", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: "Ask your documents. Verify every line.",
      })
    ).toBeVisible();

    // Select question 2
    await page
      .getByRole("button", {
        name: /Why were hybrid vans used on longer routes/i,
      })
      .click();

    // Passage § 1 highlights and SVG connector is rendered on desktop
    const svgPath = page.locator(
      '[aria-label="Interactive document citation demo"] svg path'
    );
    await expect(svgPath).toBeVisible();

    // Citation badge appears and shows Floating UI evidence popover on hover
    const citationBtn = page.getByRole("button", { name: /p\. 1/i });
    await expect(citationBtn).toBeVisible();
    await citationBtn.hover();
    await expect(page.getByText(/Evidence · Page 1/i)).toBeVisible();

    // Select unanswerable question 4 -> Refusal card renders & SVG connector hides
    await page
      .getByRole("button", {
        name: /What was Northwind's net profit margin in Q4\?/i,
      })
      .click();

    await expect(page.getByText(/Refusal · Weak Evidence/i)).toBeVisible();
    await expect(svgPath).toHaveCount(0);

    // Evaluation Benchmarks table has 4 metric rows
    await expect(
      page.locator("#evaluations tbody tr")
    ).toHaveCount(4);
  });

  test("respects prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    await page
      .getByRole("button", {
        name: /What was the Columbus hub turnaround improvement\?/i,
      })
      .click();

    // Answer should appear immediately without waiting for streaming interval
    await expect(
      page.getByText(/Cross-dock turnaround at the Columbus hub improved/i)
    ).toBeVisible({ timeout: 500 });
  });

  test("mobile layout has zero horizontal overflow and hides SVG connector", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    const svgPath = page.locator(
      '[aria-label="Interactive document citation demo"] svg path'
    );
    await expect(svgPath).toHaveCount(0);
  });

  test("redirects unauthenticated users from /dashboard and /workspace to /login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?next=%2Fworkspace/);

    await page.getByRole("tab", { name: "Create account" }).click();
    await expect(
      page.getByRole("button", { name: "Create free account" })
    ).toBeVisible();
  });
});
