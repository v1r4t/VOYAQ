import { test, expect } from "@playwright/test";

test.describe("Presentation deck", () => {
  test("serves the deck publicly at /presentation", async ({ page }) => {
    const response = await page.goto("/presentation");
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe("/presentation");
    await expect(page.getByRole("heading", { name: /group travel, finally bookable/i })).toBeVisible();
  });
});
