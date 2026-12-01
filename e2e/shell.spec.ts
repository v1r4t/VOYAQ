import { test, expect } from "@playwright/test";
import {
  dismissConsensus,
  mockSupabaseSession,
  seedMockSquad,
} from "./helpers";

test.describe("Authenticated shell", () => {
  test.beforeEach(async ({ page }) => {
    await mockSupabaseSession(page);
    await seedMockSquad(page);
  });

  test("keeps the primary navigation on latest, toolkit and settings", async ({ page }) => {
    await page.goto("/dashboard");
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav).toBeVisible();

    await page.getByRole("link", { name: "Latest" }).first().click();
    await expect(page).toHaveURL(/\/latest/);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Latest" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await nav.getByRole("link", { name: "Toolkit" }).click();
    await expect(page).toHaveURL(/\/toolkit/);
    await expect(nav).toBeVisible();

    await page.goto("/settings");
    await expect(nav).toBeVisible();
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  });

  test("keeps the mobile tab bar on latest and workspace", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/latest");
    const mobileNav = page.getByRole("navigation", { name: "Mobile primary" });
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Latest" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.goto("/workspace/test-squad-1");
    await dismissConsensus(page);
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "My Squads" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("workspace tab deep link survives a refresh", async ({ page }) => {
    await page.goto("/workspace/test-squad-1?tab=dates");
    await dismissConsensus(page);

    const datesTab = page.getByRole("tab", { name: "Dates", exact: true });
    await expect(datesTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Date Proposals", { exact: true })).toBeVisible();

    await page.reload();
    await dismissConsensus(page);
    await expect(
      page.getByRole("tab", { name: "Dates", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
  });

  test("join dialog is accessible and closes on Escape", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /join with code/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});
