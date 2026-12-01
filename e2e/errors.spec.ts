import { test, expect } from "@playwright/test";
import { mockSupabaseSession, seedMockSquad } from "./helpers";

test.describe("Error States", () => {
  test("invalid trip shows a not-found screen", async ({ page }) => {
    await mockSupabaseSession(page);
    await seedMockSquad(page);
    await page.goto("/trip/nonexistent");
    await expect(page.getByText("Trip not found")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /back to dashboard/i })).toBeVisible();
  });

  test("invalid workspace shows a not-found screen", async ({ page }) => {
    await mockSupabaseSession(page);
    await seedMockSquad(page);
    await page.goto("/workspace/nonexistent");
    await expect(page.getByText("Squad not found")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /back to dashboard/i })).toBeVisible();
  });

  test("invalid invite code shows error", async ({ page }) => {
    await page.goto("/join/invalid-code");
    await expect(page.locator("text=Invalid Invite Code")).toBeVisible();
  });
});
