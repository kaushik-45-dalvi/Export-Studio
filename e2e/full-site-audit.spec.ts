import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const ALL_ROUTES = [
  "/",
  "/guide/",
  "/help/",
  "/privacy/",
  "/terms/",
  "/app/dashboard/",
  "/app/import/",
  "/app/followers/",
  "/app/discover/",
  "/app/memories/",
  "/app/wrapped/",
  "/app/group/",
  "/app/media/",
  "/app/planner/",
  "/app/captions/",
  "/app/share/",
  "/app/stats/",
  "/app/data/",
];

const AXE_ROUTES = [
  "/",
  "/guide/",
  "/help/",
  "/privacy/",
  "/app/dashboard/",
  "/app/import/",
  "/app/media/",
  "/app/planner/",
  "/app/captions/",
  "/app/data/",
];

test.describe("Full Webapp Audit (All 18 routes, mobile & desktop overflow, console errors, broken images, axe, emoji picker)", () => {
  test("every route renders cleanly on desktop (1280x800) with 0 console/page errors and 0 broken images", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Ignore blocked third-party analytics calls in isolated local static E2E server
        if (!text.includes("umami") && !text.includes("googletagmanager") && !text.includes("google-analytics")) {
          errors.push(`console.error: ${text}`);
        }
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    for (const route of ALL_ROUTES) {
      const resp = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(resp?.status(), `${route} HTTP status`).toBe(200);
      await expect(page.locator("h1").first(), `${route} H1`).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, `${route} desktop horizontal overflow`).toBeLessThanOrEqual(2);

      const brokenImgs = await page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((img) => img.complete && img.naturalWidth === 0)
          .map((img) => img.getAttribute("src"))
      );
      expect(brokenImgs, `${route} broken images`).toEqual([]);
    }

    expect(errors).toEqual([]);
  });

  test("mobile (390x844) layout has zero horizontal overflow across all 18 routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ALL_ROUTES) {
      const resp = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(resp?.status(), `${route} mobile HTTP`).toBe(200);
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, `${route} mobile horizontal overflow`).toBeLessThanOrEqual(2);
    }
  });

  test("axe accessibility audit passes cleanly across core marketing and creator routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const route of AXE_ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1").first()).toBeVisible();
      const result = await new AxeBuilder({ page })
        .disableRules(["color-contrast"])
        .analyze();
      expect(result.violations, `axe violations on ${route}`).toEqual([]);
    }
  });

  test("full Emoji Picker search, categories, recents, and Caption-to-Planner handoff work end to end", async ({
    page,
  }) => {
    await page.goto("/app/captions/");
    const editor = page.getByLabel("Caption body");
    await editor.fill("Morning walk ");

    // Switch category tab -> Travel
    await page.getByRole("tab", { name: /Travel/i }).click();
    await page.getByRole("button", { name: /Insert emoji ✈️/ }).click();
    await expect(editor).toHaveValue(/✈️/);

    // Search for "coffee" and insert
    const search = page.getByLabel("Search emojis");
    await search.fill("coffee");
    await page.getByRole("button", { name: /Insert emoji ☕/ }).click();
    await expect(editor).toHaveValue(/☕/);

    // Clear search -> Recent tab appears containing both
    await search.fill("");
    await page.getByRole("tab", { name: /Recent/i }).click();
    await expect(page.getByRole("button", { name: /Insert emoji ☕/ })).toBeVisible();

    // Send straight to Content Planner composer
    await page.getByLabel("Caption title").fill("Morning Coffee Walk");
    await page.getByRole("button", { name: "Send to Planner" }).click();
    await expect(page).toHaveURL(/\/app\/planner\//);
    await expect(page.getByLabel("Title / Label")).toHaveValue("Morning Coffee Walk");
    await expect(page.getByLabel("Caption")).toHaveValue(/☕/);

    // Toggle compact Emoji Picker inside Planner composer
    await page.getByRole("button", { name: "Add Emojis" }).click();
    await expect(page.getByRole("region", { name: "Emoji picker" })).toBeVisible();
  });
});
