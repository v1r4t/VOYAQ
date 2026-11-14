import { test, expect } from "@playwright/test";

test.describe("Presentation deck", () => {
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
});
