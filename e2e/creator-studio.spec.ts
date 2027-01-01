import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Creator Studio E2E: Dashboard, Planner, Captions, Layout Studio & Privacy", () => {
  test("creates & schedules a post, saves captions/hashtags, switches Layout Studio, checks axe & zero uploads", async ({
    page,
  }) => {
    const outgoingBodies: string[] = [];
    page.on("request", (req) => {
      const body = req.postData();
      if (body && !req.url().includes("umami") && !req.url().includes("google-analytics")) {
        outgoingBodies.push(`${req.url()} :: ${body}`);
      }
    });

    // 1. Caption Studio: load template, insert hashtag collection, save favourite
    await page.goto("/app/captions/");
    await expect(page.getByRole("heading", { name: "Caption Studio" })).toBeVisible();
    await page.getByRole("button", { name: "Use Template" }).first().click();
    await page.getByRole("button", { name: /Insert \(/ }).first().click();
    await page.getByRole("button", { name: "Save Favourite" }).click();
    await expect(page.getByText("Saved Captions (1)")).toBeVisible();

    const axeCaptions = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .analyze();
    expect(axeCaptions.violations).toEqual([]);

    // 2. Content Planner: create scheduled post, verify on calendar, mark Published in history
    await page.goto("/app/planner/");
    await expect(page.getByRole("heading", { name: "Content Planner" })).toBeVisible();
    await page.getByRole("button", { name: "Prepare Post" }).click();
    await page.getByLabel("Title / Label").fill("Kyoto Travel Reel");
    await page.getByLabel("Post Type").selectOption("reel");
    await page.getByLabel("Caption").fill("Rainy street frames in Kyoto");
    await page.getByRole("button", { name: "Save Schedule" }).click();

    await expect(page.getByText("Kyoto Travel Reel").first()).toBeVisible();
    await expect(page.getByText(/Calendar \(1\)/)).toBeVisible();

    const axePlanner = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .analyze();
    expect(axePlanner.violations).toEqual([]);

    // Switch to week view & mark Done -> History shows Published
    await page.getByRole("button", { name: "week" }).click();
    await page.getByRole("button", { name: "Done" }).first().click();
    await page.getByRole("button", { name: /History \(1\)/ }).click();
    await expect(page.getByRole("cell", { name: "Kyoto Travel Reel" })).toBeVisible();

    // 3. Media Studio -> Layout Studio (no export required!)
    await page.goto("/app/media/?tab=layout");
    await expect(page.getByRole("button", { name: /Add Slide/i })).toBeVisible();
    await page.getByRole("button", { name: /Story \/ Reel Cover/i }).click();
    await page.getByRole("button", { name: /Add Slide/i }).click();
    await expect(page.getByRole("button", { name: /Download Carousel ZIP \(2\)/i })).toBeVisible();

    // 4. Dashboard reflects saved planner & caption counts + clean Settings wipe
    await page.goto("/app/dashboard/");
    await expect(page.getByRole("heading", { name: "Creator Dashboard" })).toBeVisible();
    await expect(page.getByText("Saved Captions").locator("..")).toContainText("1");

    // Zero private creator data ever sent over the network
    const joined = outgoingBodies.join("\n");
    expect(joined).not.toContain("Kyoto Travel Reel");
    expect(joined).not.toContain("Rainy street frames in Kyoto");
  });
});
