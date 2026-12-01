import { existsSync } from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const deckAvailable = existsSync(
  path.join(__dirname, "..", "public", "presentation", "index.html"),
);

test.describe("Presentation deck", () => {
  test.skip(!deckAvailable, "Presentation deck is local-only and absent from this checkout");

  test("serves the deck publicly at /presentation", async ({ page }) => {
    const response = await page.goto("/presentation");
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toMatch(/^\/presentation(\/index\.html)?\/?$/);
    await expect(page.getByRole("heading", { name: /group travel, finally bookable/i })).toBeVisible();
  });

  test("loads self-hosted typography without external font requests", async ({ page }) => {
    const externalFonts: string[] = [];
    const localFonts: string[] = [];

    page.on("request", (req) => {
      const url = req.url();
      if (/fonts\.(googleapis|gstatic)\.com/.test(url)) externalFonts.push(url);
      if (/\/presentation\/assets\/fonts\/.*\.woff2/.test(url)) localFonts.push(url);
    });

    await page.goto("/presentation", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    expect(externalFonts).toEqual([]);
    expect(localFonts.length).toBeGreaterThan(0);
    const syneLoaded = await page.evaluate(() =>
      Array.from(document.fonts).some(
        (font) => font.family.includes("Syne") && font.status === "loaded",
      ),
    );
    expect(syneLoaded).toBe(true);
  });

  test("has 16 slides and advances with the keyboard", async ({ page }) => {
    await page.goto("/presentation");
    await expect(page.locator(".slide")).toHaveCount(16);
    await expect(page.locator("#slide-counter")).toContainText("01 / 16");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#slide-counter")).toContainText("02 / 16");
    await expect(page.locator("body")).toHaveAttribute("data-active-slide", "1");
  });

  test("deep-links to a numbered slide", async ({ page }) => {
    await page.goto("/presentation#slide-7");
    await expect(page.locator("#slide-counter")).toContainText("07 / 16");
    await expect(page.locator("#slide-7")).toHaveClass(/is-active/);
  });

  test("opens overview and jumps to a slide", async ({ page }) => {
    await page.goto("/presentation");
    await page.keyboard.press("o");
    await expect(page.locator("#overview")).toBeVisible();
    await page.locator('#overview [data-goto="9"]').click();
    await expect(page.locator("#overview")).toBeHidden();
    await expect(page.locator("#slide-counter")).toContainText("09 / 16");
  });

  test("opens help and presenter notes", async ({ page }) => {
    await page.goto("/presentation");
    await page.keyboard.press("?");
    await expect(page.locator("#help")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("n");
    await expect(page.locator("#notes")).toBeVisible();
    await expect(page.locator("#notes")).not.toBeEmpty();
  });

  test("serves every presentation asset", async ({ request }) => {
    const assets = [
      "hero.webp",
      "dashboard.webp",
      "workspace.webp",
      "hub-overview.webp",
      "hub-map.webp",
      "itinerary.webp",
      "expenses.webp",
      "mobile-hub.webp",
      "demo-qr.svg",
    ];
    for (const asset of assets) {
      const response = await request.get(`/presentation/assets/${asset}`);
      expect(response.status(), asset).toBe(200);
      expect((await response.body()).byteLength, asset).toBeGreaterThan(1000);
    }
  });

  test("renders the opening narrative", async ({ page }) => {
    await page.goto("/presentation#slide-1");
    await expect(page.locator('#slide-1 img[src*="hero.webp"]')).toBeVisible();
    await page.goto("/presentation#slide-2");
    await expect(page.locator("#slide-2 .gap-card")).toHaveCount(3);
    await page.goto("/presentation#slide-3");
    await expect(page.locator("#slide-3 .shift-card")).toHaveCount(3);
    const quoteBg = await page
      .locator("#slide-3 .big-quote")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(quoteBg).not.toBe("rgba(0, 0, 0, 0)");
    await page.goto("/presentation#slide-4");
    await expect(page.locator("#slide-4 .funnel-step")).toHaveCount(4);
  });

  test("renders the product and agency slides", async ({ page }) => {
    await page.goto("/presentation#slide-5");
    await expect(page.locator("#slide-5 .pillar-card")).toHaveCount(3);
    await page.goto("/presentation#slide-6");
    await expect(page.locator("#slide-6 .flow-step")).toHaveCount(4);
    await page.goto("/presentation#slide-7");
    await expect(page.locator("#slide-7 .module-tile")).toHaveCount(9);
    await expect(page.locator('#slide-7 img[src*="hub-overview.webp"]')).toBeVisible();
    await page.goto("/presentation#slide-8");
    await expect(page.locator("#slide-8 .brief-card")).toBeVisible();
  });

  test("renders the business and expansion slides", async ({ page }) => {
    await page.goto("/presentation#slide-9");
    await expect(page.locator("#slide-9 .revenue-card")).toHaveCount(3);
    await page.goto("/presentation#slide-10");
    await expect(page.locator("#slide-10 .moat-card")).toHaveCount(3);
    await page.goto("/presentation#slide-11");
    await expect(page.locator("#slide-11 .expansion-col")).toHaveCount(3);
    await page.goto("/presentation#slide-12");
    await expect(page.locator("#slide-12 .fact-card")).toHaveCount(6);
  });

  test("renders the closing and ask slides", async ({ page }) => {
    await page.goto("/presentation#slide-13");
    await expect(page.locator("#slide-13 .roadmap-phase")).toHaveCount(3);
    await page.goto("/presentation#slide-14");
    await expect(page.locator("#slide-14 .founder-card")).toBeVisible();
    await expect(page.locator("#slide-14").getByText("Dhruva V")).toBeVisible();
    await page.goto("/presentation#slide-15");
    await expect(page.locator("#slide-15 .ask-card")).toHaveCount(3);
    await page.goto("/presentation#slide-16");
    await expect(
      page.getByRole("heading", { name: /let’s make group travel bookable/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /dhruvav0308@gmail.com/i }),
    ).toHaveAttribute("href", "mailto:dhruvav0308@gmail.com");
    await expect(
      page.getByRole("link", { name: /voyaq\.vercel\.app/i }),
    ).toHaveAttribute("href", "https://voyaq.vercel.app");
    await expect(page.locator('#slide-16 img[src*="demo-qr.svg"]')).toBeVisible();
  });

  test("switches to document mode on narrow phones without overflow", async ({ page }) => {
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      await page.goto("/presentation");
      await expect(page.locator(".slide")).toHaveCount(16);
      await expect(page.locator(".slide:visible")).toHaveCount(16);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test("prints all slides", async ({ page }) => {
    await page.goto("/presentation");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".slide:visible")).toHaveCount(16);
  });

  test("respects reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/presentation");
    const duration = await page
      .locator("#progress")
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(parseFloat(duration)).toBeLessThan(0.05);
  });

  test("has no critical or serious accessibility violations in document mode", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/presentation");
    await expect(page.locator(".slide:visible")).toHaveCount(16);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const blocking = results.violations.filter(
      (violation) =>
        violation.impact === "critical" || violation.impact === "serious",
    );
    expect(
      blocking.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.length,
      })),
    ).toEqual([]);
  });
});
