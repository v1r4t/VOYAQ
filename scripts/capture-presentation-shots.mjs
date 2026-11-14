import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import QRCode from "qrcode";
import sharp from "sharp";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const OUT_DIR = path.resolve("public/presentation/assets");
const DEMO_URL = "https://voyaq.vercel.app";
const HIDE_DEV_STYLE = `
  nextjs-portal,
  [data-nextjs-dev-tools-button],
  #next-logo,
  [data-nextjs-toast] {
    display: none !important;
  }
`;

const members = [
  {
    id: "user-1",
    name: "Aarav",
    initial: "A",
    color: "bg-blue-500",
    upiId: "aarav@upi",
    verified: true,
    joinedAt: "2026-01-08T10:00:00.000Z",
  },
  {
    id: "user-2",
    name: "Meera",
    initial: "M",
    color: "bg-green-500",
    verified: true,
    joinedAt: "2026-01-08T10:04:00.000Z",
  },
  {
    id: "user-3",
    name: "Kabir",
    initial: "K",
    color: "bg-purple-500",
    verified: false,
    joinedAt: "2026-01-08T10:09:00.000Z",
  },
];

const baseSquad = {
  name: "Goa Crew",
  destination: "Goa",
  createdBy: "mock-user-id",
  lockedDestination: "Goa",
  budgetPerPerson: 15000,
  memberLimit: 5,
  members,
  inviteCode: "goa-trip-abc",
  status: "voting",
  createdAt: "2026-01-08T10:00:00.000Z",
  destinations: ["Goa", "Manali", "Gokarna"],
  votes: [
    { memberId: "user-1", destination: "Goa" },
    { memberId: "user-2", destination: "Goa" },
    { memberId: "user-3", destination: "Manali" },
  ],
  budgetPreferences: [
    { memberId: "user-1", amount: 15000 },
    { memberId: "user-2", amount: 12000 },
  ],
  dateProposals: [],
  polls: [],
  expenses: [],
};

const lockedSquad = {
  ...baseSquad,
  id: "test-squad-1",
  status: "booked",
  lockedBudget: 15000,
  lockedDates: { start: "2026-08-15", end: "2026-08-18" },
};

const workspaceSquad = {
  ...baseSquad,
  id: "workspace-squad",
  name: "Gokarna Crew",
  destination: "Gokarna",
  lockedDestination: undefined,
  inviteCode: "gokarna-trip-xyz",
  destinations: ["Gokarna", "Goa", "Manali"],
  votes: [
    { memberId: "user-1", destination: "Gokarna" },
    { memberId: "user-2", destination: "Goa" },
    { memberId: "user-3", destination: "Gokarna" },
  ],
};

const expenses = [
  {
    id: "exp_1",
    description: "Beach shack dinner",
    amount: 2400,
    paidBy: "user-1",
    splitAmong: ["user-1", "user-2", "user-3"],
    date: "2026-08-15",
    category: "food",
    createdAt: "2026-08-15T20:30:00.000Z",
  },
  {
    id: "exp_2",
    description: "Scooter rentals",
    amount: 1800,
    paidBy: "user-2",
    splitAmong: ["user-1", "user-2", "user-3"],
    date: "2026-08-16",
    category: "transport",
    createdAt: "2026-08-16T09:10:00.000Z",
  },
  {
    id: "exp_3",
    description: "Hostel deposit",
    amount: 6000,
    paidBy: "user-3",
    splitAmong: ["user-1", "user-2", "user-3"],
    date: "2026-08-14",
    category: "stay",
    createdAt: "2026-08-14T17:45:00.000Z",
  },
];

const user = { id: "mock-user-id", display_name: "Dhruva" };

async function createPage(browser, mobile = false) {
  const context = await browser.newContext(
    mobile
      ? {
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 3,
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  );

  await context.addInitScript(
    ({ user, squads, expenses }) => {
      localStorage.setItem("voyaq_dev_user", JSON.stringify(user));
      localStorage.setItem("voyaq_squads_v1", JSON.stringify(squads));
      localStorage.setItem("voyaq_pending_mutations", "[]");
      localStorage.setItem("voyaq_expenses_test-squad-1", JSON.stringify(expenses));
    },
    { user, squads: [lockedSquad, workspaceSquad], expenses },
  );

  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  return { context, page };
}

async function hideDevTools(page) {
  await page.addStyleTag({ content: HIDE_DEV_STYLE });
}

async function screenshot(page, name) {
  await hideDevTools(page);
  const tempFile = path.join(OUT_DIR, `.tmp-${name}`);
  const outputFile = path.join(OUT_DIR, name.replace(/\.png$/, ".webp"));
  await page.screenshot({ path: tempFile });
  await sharp(tempFile)
    .resize({ width: 2200, withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(outputFile);
  await rm(tempFile, { force: true });
  console.log(`wrote ${path.relative(process.cwd(), outputFile)}`);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();

  const desktop = await createPage(browser);
  const page = desktop.page;

  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(4500);
  await screenshot(page, "hero.png");

  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await screenshot(page, "dashboard.png");

  await page.goto(`${BASE_URL}/workspace/workspace-squad`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Destinations", exact: true }).click();
  await page.waitForTimeout(1600);
  await screenshot(page, "workspace.png");

  await page.goto(`${BASE_URL}/trip/test-squad-1/hub`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(4500);
  await screenshot(page, "hub-overview.png");

  await page.getByRole("button", { name: "Map", exact: true }).click();
  await page.waitForSelector(".leaflet-container", { timeout: 15000 });
  const attractionsToggle = page.getByRole("button", { name: /attractions/i });
  if (await attractionsToggle.isVisible().catch(() => false)) {
    await attractionsToggle.click();
    await page.waitForTimeout(400);
    await attractionsToggle.click();
  }
  await page
    .waitForFunction(
      () =>
        document.querySelectorAll(".leaflet-marker-icon").length > 1 &&
        document.querySelectorAll(".leaflet-tile-loaded").length > 4,
      { timeout: 20000 },
    )
    .catch(() => {});
  await page.waitForTimeout(2000);
  await screenshot(page, "hub-map.png");

  await page.getByRole("button", { name: "Itinerary", exact: true }).click();
  await page.getByText("AI ITINERARY", { exact: false }).first().waitFor({
    timeout: 25000,
  });
  await page.waitForTimeout(1200);
  await screenshot(page, "itinerary.png");

  await page.goto(`${BASE_URL}/trip/test-squad-1/expenses`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(1600);
  await screenshot(page, "expenses.png");

  await desktop.context.close();

  const mobile = await createPage(browser, true);
  await mobile.page.goto(`${BASE_URL}/trip/test-squad-1/hub`, {
    waitUntil: "networkidle",
  });
  await mobile.page.waitForTimeout(4500);
  await screenshot(mobile.page, "mobile-hub.png");
  await mobile.context.close();

  await browser.close();

  const qr = await QRCode.toString(DEMO_URL, {
    type: "svg",
    margin: 1,
    width: 240,
    color: { dark: "#2D2A24", light: "#FFFFFF" },
  });
  const qrFile = path.join(OUT_DIR, "demo-qr.svg");
  await writeFile(qrFile, qr, "utf8");
  console.log(`wrote ${path.relative(process.cwd(), qrFile)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
