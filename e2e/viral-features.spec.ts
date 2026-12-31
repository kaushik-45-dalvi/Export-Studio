import { test, expect, type BrowserContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const RTDB_HOST = "https://export-studio-default-rtdb.firebaseio.com";

/**
 * In-memory RTDB-compatible signaling mock shared across Playwright browser contexts.
 * Also records every signaling payload so the test can assert ZERO stats/usernames ever touch signaling!
 */
class MockRtdbServer {
  data = new Map<string, unknown>();
  recordedPayloads: Array<{ method: string; url: string; body: string }> = [];
  private seq = 0;

  private normalizePath(urlStr: string): string {
    const u = new URL(urlStr);
    return u.pathname.replace(/\.json$/, "").replace(/\/+$/, "") || "/";
  }

  private getAt(p: string): unknown {
    if (p === "/") {
      const obj: Record<string, unknown> = {};
      this.data.forEach((v, k) => (obj[k] = v));
      return obj;
    }
    const exact = this.data.get(p);
    if (exact !== undefined) return exact;
    const prefix = p + "/";
    const children: Record<string, unknown> = {};
    let found = false;
    this.data.forEach((v, k) => {
      if (k.startsWith(prefix)) {
        found = true;
        const rest = k.slice(prefix.length);
        if (!rest.includes("/")) {
          children[rest] = v;
        } else {
          const first = rest.split("/")[0]!;
          const existing = (children[first] as Record<string, unknown>) || {};
          const sub = rest.slice(first.length + 1);
          existing[sub] = v;
          children[first] = existing;
        }
      }
    });
    return found ? children : null;
  }

  private deleteAt(p: string): void {
    this.data.delete(p);
    const prefix = p + "/";
    for (const k of Array.from(this.data.keys())) {
      if (k.startsWith(prefix)) this.data.delete(k);
    }
  }

  async install(context: BrowserContext) {
    await context.route(`${RTDB_HOST}/**`, async (route) => {
      const req = route.request();
      const method = req.method();
      const path = this.normalizePath(req.url());
      const bodyText = req.postData() || "";
      this.recordedPayloads.push({ method, url: req.url(), body: bodyText });

      // Enforce locked-room rule like database.rules.json
      const partMatch = path.match(/^\/rooms\/([^/]+)\/participants\/([^/]+)$/);
      if (method === "PUT" && partMatch) {
        const roomMeta = this.data.get(`/rooms/${partMatch[1]}/meta`) as { locked?: boolean } | undefined;
        if (roomMeta?.locked) {
          await route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "Permission denied: room locked" }) });
          return;
        }
      }

      if (method === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(this.getAt(path)),
        });
      } else if (method === "PUT") {
        this.deleteAt(path);
        const parsed = bodyText ? JSON.parse(bodyText) : null;
        this.data.set(path, parsed);
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(parsed) });
      } else if (method === "POST") {
        const id = `sig_${++this.seq}`;
        const parsed = bodyText ? JSON.parse(bodyText) : null;
        this.data.set(`${path}/${id}`, parsed);
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ name: id }) });
      } else if (method === "DELETE") {
        this.deleteAt(path);
        await route.fulfill({ status: 200, contentType: "application/json", body: "null" });
      } else {
        await route.fulfill({ status: 405, body: "Method not allowed" });
      }
    });
  }
}

async function importSample(page: import("@playwright/test").Page, which: "Dec" | "Oct" = "Dec") {
  await page.goto("/app/import/");
  const btnName = which === "Dec" ? /Load Dec Sample/i : /Load Oct Sample/i;
  await page.getByRole("button", { name: btnName }).click();
  await expect(page.getByText(/imported!/i)).toBeVisible({ timeout: 20_000 });
}

test.describe("Export Studio viral features E2E, privacy, WebRTC & a11y", () => {
  test("Features 1 & 3: Mystery Reveal, First Post Throwback, keyboard nav, axe audit, zero data upload", async ({
    page,
  }) => {
    const outgoingBodies: string[] = [];
    page.on("request", (req) => {
      const body = req.postData();
      if (body && !req.url().includes("umami") && !req.url().includes("google-analytics")) {
        outgoingBodies.push(`${req.url()} :: ${body}`);
      }
    });

    await importSample(page, "Dec");

    // FEATURE 1: Mystery Reveal Wrapped
    await page.goto("/app/wrapped/");
    await expect(page.getByRole("button", { name: "Reveal my year" })).toBeVisible();
    await page.getByRole("button", { name: "Reveal my year" }).click();

    const dialog = page.getByRole("dialog", { name: "Mystery Reveal Wrapped" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Total Posts", { exact: true })).toBeVisible();

    // Keyboard navigation through steps (handle auto-advance gracefully by pausing first if shown)
    const pauseBtn = dialog.getByRole("button", { name: "Pause auto-advance" });
    if (await pauseBtn.isVisible()) await pauseBtn.click();
    await page.keyboard.press("ArrowRight");
    await expect(dialog.getByText("Busiest Month", { exact: true })).toBeVisible();

    // Skip to final cards screen
    await dialog.getByRole("button", { name: "Skip" }).click();
    await expect(dialog.getByRole("button", { name: /Download Archetype/i })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Download Roast/i })).toBeVisible();
    await expect(dialog.getByText(/built-in thresholds/i)).toBeVisible();

    // Toggle Soften it & aspect size 1:1
    await dialog.getByRole("button", { name: /Soften it/i }).click();
    await expect(dialog.getByText(/Softened ON/i)).toBeVisible();
    await dialog.getByRole("button", { name: "1:1" }).click();

    // Accessibility check on reveal cards dialog
    const axeReveal = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .disableRules(["color-contrast"])
      .analyze();
    expect(axeReveal.violations).toEqual([]);

    await dialog.getByRole("button", { name: "Close reveal" }).click();
    await expect(dialog).toBeHidden();

    // FEATURE 3: First Post Throwback on Memories page (including fallback check)
    await page.goto("/app/memories/");
    await expect(page.getByText("First Post Throwback")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Where it started" })).toBeVisible();
    await expect(page.getByText(/Blur faces reminder/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Earliest Reel" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Earliest Story" })).toBeVisible();

    // Toggle Hide Caption
    await page.getByRole("button", { name: "Hide Caption" }).click();
    await expect(page.getByText("Caption hidden for privacy.")).toBeVisible();

    // Privacy assertion: zero imported usernames/captions ever left in any request body
    const joined = outgoingBodies.join("\n");
    expect(joined).not.toContain("sketchbook.maya");
    expect(joined).not.toContain("Midnight graphite study");
    expect(joined).not.toContain("Private text");
  });

  test("Feature 2: Group Wrapped P2P exchanges stats across 2 contexts, rejects 3rd when locked, zero stats in signaling, axe clean", async ({
    browser,
  }) => {
    const rtdb = new MockRtdbServer();

    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const ctxC = await browser.newContext();
    await rtdb.install(ctxA);
    await rtdb.install(ctxB);
    await rtdb.install(ctxC);

    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();
    const pageC = await ctxC.newPage();

    // Import distinct synthetic exports in A and B (and C)
    await importSample(pageA, "Dec");
    await importSample(pageB, "Oct");
    await importSample(pageC, "Oct");

    // Host A creates a room and reviews consent preview
    await pageA.goto("/app/group/");
    const axeLobby = await new AxeBuilder({ page: pageA })
      .disableRules(["color-contrast"])
      .analyze();
    expect(axeLobby.violations).toEqual([]);

    await pageA.getByRole("button", { name: "Start a group" }).click();
    await expect(pageA.getByText(/Exact payload sent via WebRTC/i)).toBeVisible();
    const consentText = await pageA.getByRole("main").innerText();
    const codeMatch = consentText.match(/ROOM\s+([A-Z0-9]{10,16})/i);
    expect(codeMatch).toBeTruthy();
    const roomCode = codeMatch![1]!;

    await pageA.getByLabel(/Display name/i).fill("Host Owl");
    await pageA.getByRole("button", { name: "Share these stats" }).click();
    await expect(pageA.getByText("Room Code")).toBeVisible();

    // Friend B joins using the room code
    await pageB.goto(`/app/group/?room=${roomCode}`);
    await expect(pageB.getByLabel("Room code")).toHaveValue(roomCode);
    await pageB.getByRole("button", { name: /Preview & Join/i }).click();
    await pageB.getByLabel(/Display name/i).fill("Pixel Fox");
    await pageB.getByRole("button", { name: "Share these stats" }).click();

    // Both contexts should connect via WebRTC DataChannel and display BOTH display names
    await expect(pageA.getByText("Pixel Fox").first()).toBeVisible({ timeout: 25_000 });
    await expect(pageB.getByText("Host Owl").first()).toBeVisible({ timeout: 25_000 });
    await expect(pageA.getByText("2 / 6 connected")).toBeVisible();
    await expect(pageB.getByText("2 / 6 connected")).toBeVisible();

    // Both render identical group insights total (15 + 15 = 30)
    const totalA = await pageA.getByText("Total Posts").locator("..").innerText();
    const totalB = await pageB.getByText("Total Posts").locator("..").innerText();
    expect(totalA).toBe(totalB);

    // Host locks the room -> 3rd context trying to join must be rejected
    await pageA.getByRole("button", { name: "Lock Room" }).click();
    await expect(pageA.getByText("Locked", { exact: true })).toBeVisible();

    await pageC.goto(`/app/group/?room=${roomCode}`);
    await pageC.getByRole("button", { name: /Preview & Join/i }).click();
    await pageC.getByLabel(/Display name/i).fill("Late Guest");
    await pageC.getByRole("button", { name: "Share these stats" }).click();
    await expect(pageC.getByRole("main").getByRole("alert")).toContainText(/locked/i);

    // Critical privacy check: signaling server NEVER saw any stats, display names, or IG handles!
    const allSignaling = JSON.stringify(rtdb.recordedPayloads);
    expect(allSignaling).not.toContain("totalPosts");
    expect(allSignaling).not.toContain("postsByMonth");
    expect(allSignaling).not.toContain("Host Owl");
    expect(allSignaling).not.toContain("Pixel Fox");
    expect(allSignaling).not.toContain("sketchbook.maya");

    await ctxA.close();
    await ctxB.close();
    await ctxC.close();
  });
});
