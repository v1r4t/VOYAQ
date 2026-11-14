# VOYAQ Agency Presentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 16-slide, agency-facing presentation website at `/presentation` in the existing VOYAQ visual language, portable offline and printable to PDF.

**Architecture:** Static `index.html` + `styles.css` + `script.js` under `public/presentation/`, served by Next through a rewrite and a public proxy allowlist. Self-hosted WOFF2 fonts, real product screenshots captured from the running app, vanilla JS navigation, no external runtime dependencies.

**Tech Stack:** HTML, CSS, vanilla JS, Next.js 16 routing, Playwright for verification, existing VOYAQ design tokens.

**Spec:** `docs/superpowers/specs/2026-11-14-voyaq-agency-presentation-design.md`

## Global Constraints

- Exactly 16 slides. Slide 1 is the cover; slide 16 is the close.
- Palette: surface `#F5F0EB`, surface-alt `#EDE6DF`, card `#FFFFFF`, ink `#2D2A24`, ink-light `#5C554A`, accent `#A8512E`, accent-light `#C96A45`, peach `#F0D5C9`, clay `#C4A99A`, success `#4A7C59`, warning `#C49B3C`, error `#B84A4A`.
- Type: Syne (display), Space Grotesk (body), JetBrains Mono (labels/data), all self-hosted as WOFF2.
- 2px ink borders, 8px radius, hard offset shadows, no gradients as primary surfaces, no stock photography.
- No fabricated metrics, revenue, user counts, agency logos, commission %, investment amount, or earn-out terms.
- The Goa weekend example (8 travellers, 3 days, ₹15,000 pp) must be labelled “illustrative.”
- Founder: Dhruva V, Founder. Email: `dhruvav0308@gmail.com`. LinkedIn: `https://www.linkedin.com/in/dhruva-vura/`. No phone.
- The deck is `noindex, nofollow`, not in the sitemap, and not linked from the main app navigation.
- No external JavaScript, no CDN fonts, no runtime network dependency except the live-demo link and QR target.
- Do not change the main app UI, product components, or visual system.
- Public URL: `https://voyaq.vercel.app/presentation`.

## Review Focus

- **Routing:** `/presentation` must return the deck directly, not redirect to `/auth`; `/presentation/assets/*` must load without auth.
- **Offline fidelity:** self-hosted fonts must load and the deck must not request Google Fonts.
- **Print:** all 16 slides must print as separate 16:9 pages, not just the active slide.
- **Mobile overflow:** fixed desktop grids must collapse without horizontal scrolling at 390px.
- **Commercial integrity:** slides 9, 13, and 15 must not introduce invented percentages, amounts, or terms.

---

## File Structure

- Create `public/presentation/index.html` — deck markup, 16 slides, meta, font links, CSS/JS links.
- Create `public/presentation/styles.css` — tokens, layout, slide chrome, components, responsive, print.
- Create `public/presentation/script.js` — navigation, hash routing, overview, help, notes, fullscreen, touch.
- Create `public/presentation/assets/fonts/` — self-hosted WOFF2 files.
- Create `public/presentation/assets/*.png` — product screenshots and QR.
- Create `scripts/capture-presentation-shots.mjs` — reproducible screenshot capture.
- Create `scripts/fetch-presentation-fonts.mjs` — one-time font downloader, committed for reproducibility.
- Create `e2e/presentation.spec.ts` — routing, navigation, assets, offline, mobile, print, accessibility.
- Modify `src/proxy.ts` — public allowlist for `/presentation` and `/presentation/*`.
- Modify `next.config.mjs` — rewrite `/presentation` → `/presentation/index.html`.
- Modify `src/app/robots.ts` — disallow `/presentation`.
- Modify `docs/superpowers/specs/2026-11-14-voyaq-agency-presentation-design.md` only if implementation reveals a necessary correction.

---

### Task 1: Public routing and deck skeleton

**Files:**
- Create: `public/presentation/index.html`
- Create: `public/presentation/styles.css`
- Create: `public/presentation/script.js`
- Create: `e2e/presentation.spec.ts`
- Modify: `src/proxy.ts`
- Modify: `next.config.mjs`
- Modify: `src/app/robots.ts`

**Interfaces:**
- Consumes: existing Next proxy and config.
- Produces: `/presentation` returns 200 with the deck HTML; `/presentation/assets/*` is public; `robots.txt` disallows `/presentation`.

- [ ] **Step 1: Write the failing route test**

Create `e2e/presentation.spec.ts`:

```ts
import { test, expect } from "@playwright/test";

test.describe("Presentation deck", () => {
  test("serves the deck publicly at /presentation", async ({ page }) => {
    const response = await page.goto("/presentation");
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe("/presentation");
    await expect(page.getByRole("heading", { name: /group travel, finally bookable/i })).toBeVisible();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test e2e/presentation.spec.ts --project=chromium --reporter=line`  
Expected: FAIL — redirect to `/auth` or 404.

- [ ] **Step 3: Make `/presentation` public and add the rewrite**

In `src/proxy.ts`, add `"/presentation"` to `PUBLIC_ROUTES` and add:

```ts
if (pathname.startsWith("/presentation/")) return true;
```

In `next.config.mjs`, add after `redirects()`:

```js
async rewrites() {
  return [
    {
      source: "/presentation",
      destination: "/presentation/index.html",
    },
    {
      source: "/presentation/",
      destination: "/presentation/index.html",
    },
  ];
},
```

In `src/app/robots.ts`, add `"/presentation"` to `disallow`.

- [ ] **Step 4: Create the deck skeleton**

`public/presentation/index.html` must contain:

- `<!doctype html>`, `lang="en"`, `<meta name="robots" content="noindex, nofollow">`
- Title: `VOYAQ — Agency Partnership`
- `<link rel="stylesheet" href="./styles.css">`
- `<script src="./script.js" defer></script>`
- `<main id="deck">` with 16 `<section class="slide" id="slide-1" data-slide="1">` elements.
- Slide 1 contains the cover headline **Group travel, finally bookable.**
- Slides 2–16 contain their section labels as headings, to be filled in later tasks.

`styles.css` must set the base palette variables and a minimal centered slide layout. `script.js` may be an empty file for this task.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add public/presentation src/proxy.ts next.config.mjs src/app/robots.ts e2e/presentation.spec.ts
git commit -m "feat: scaffold public presentation deck route"
```

---

### Task 2: Self-hosted fonts and design tokens

**Files:**
- Create: `scripts/fetch-presentation-fonts.mjs`
- Create: `public/presentation/assets/fonts/*.woff2`
- Modify: `public/presentation/styles.css`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- Produces: CSS custom properties `--font-display`, `--font-body`, `--font-mono`; four `@font-face` families with local URLs.
- Font files: Syne 700/800, Space Grotesk 400/500/600/700, JetBrains Mono 500/700. Latin subset is sufficient.

- [ ] **Step 1: Write the failing offline-font test**

Append to `e2e/presentation.spec.ts`:

```ts
test("loads typography without external font requests", async ({ page }) => {
  const externalFonts: string[] = [];
  page.on("request", (req) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) externalFonts.push(req.url());
  });
  await page.goto("/presentation", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  expect(externalFonts).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check("700 16px Syne"))).toBe(true);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test e2e/presentation.spec.ts -g "offline" --project=chromium --reporter=line`  
Expected: FAIL — Syne is not loaded.

- [ ] **Step 3: Add the font downloader**

Create `scripts/fetch-presentation-fonts.mjs`. It fetches the Google Fonts CSS for the required families/weights with a modern browser User-Agent, parses the `src: url(...)` WOFF2 URLs, downloads them into `public/presentation/assets/fonts/`, and writes stable names:

```text
syne-700.woff2
syne-800.woff2
space-grotesk-400.woff2
space-grotesk-500.woff2
space-grotesk-600.woff2
space-grotesk-700.woff2
jetbrains-mono-500.woff2
jetbrains-mono-700.woff2
```

If Google returns a variable-font URL, download the variable WOFF2 once and declare the required weights with the same file.

Run: `node scripts/fetch-presentation-fonts.mjs`

- [ ] **Step 4: Declare the fonts and tokens in CSS**

Add `@font-face` blocks with `font-display: swap` and local URLs. Define the token variables:

```css
:root {
  --surface: #F5F0EB;
  --surface-alt: #EDE6DF;
  --card: #FFFFFF;
  --ink: #2D2A24;
  --ink-light: #5C554A;
  --accent: #A8512E;
  --accent-light: #C96A45;
  --peach: #F0D5C9;
  --clay: #C4A99A;
  --success: #4A7C59;
  --warning: #C49B3C;
  --error: #B84A4A;
  --border: 2px solid var(--ink);
  --radius: 8px;
  --shadow: 6px 6px 0 var(--ink);
  --shadow-sm: 3px 3px 0 var(--ink);
  --font-display: "Syne", sans-serif;
  --font-body: "Space Grotesk", sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts -g "offline" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add scripts/fetch-presentation-fonts.mjs public/presentation/assets/fonts public/presentation/styles.css e2e/presentation.spec.ts
git commit -m "feat: self-host presentation typography"
```

---

### Task 3: Slide shell, chrome, keyboard, and hash routing

**Files:**
- Modify: `public/presentation/index.html`
- Modify: `public/presentation/styles.css`
- Modify: `public/presentation/script.js`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- HTML contract: `#deck`, `.slide[data-slide][data-section]`, `#slide-counter`, `#progress`, `#prev`, `#next`.
- JS contract: `window.VOYAQ_DECK = { goTo(index: number): void; next(): void; prev(): void; current(): number; total: number }`.
- `document.body.dataset.activeSlide` is the zero-based active index.
- Hash format: `#slide-7` (one-based).

- [ ] **Step 1: Write the failing navigation tests**

Append:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx playwright test e2e/presentation.spec.ts -g "keyboard|deep-links" --project=chromium --reporter=line`  
Expected: FAIL — no counter or active-slide behavior.

- [ ] **Step 3: Add the deck chrome and slide structure**

Add to `index.html`:

- Fixed top bar with `VOYAQ / AGENCY PARTNERSHIP` and `#slide-counter`.
- Fixed bottom progress track with `#progress`.
- Prev/next buttons `#prev` / `#next` with `aria-label`.
- A `<div class="slide-inner">` inside every slide.
- `data-section` on every slide: `Cover`, `Opportunity`, `Insight`, `Product`, `Agency`, `Business`, `Expansion`, `Traction`, `Roadmap`, `Team`, `Ask`, `Close`.

Add CSS:

- `.slide` positioned absolutely, full viewport, hidden by default.
- `.slide.is-active` visible.
- `.slide-inner` max-width 1240px, centered, padding 48–72px.
- Slide number watermark, mono section label, 2px borders, hard shadows.
- `#prev`/`#next` 48px square buttons.
- `#progress` width updates via a CSS custom property `--progress`.

- [ ] **Step 4: Implement navigation in `script.js`**

Requirements:

- Read all `.slide` elements in DOM order.
- `goTo(index)` clamps, toggles `.is-active`, sets `inert` on inactive slides, updates `#slide-counter` to `NN / 16`, updates `#progress` to `${(index + 1) / total * 100}%`, sets `body.dataset.activeSlide`, and calls `history.replaceState(null, "", "#slide-N")` without triggering a scroll.
- Keyboard: `ArrowRight`, `ArrowDown`, `Space`, `PageDown` → next; `ArrowLeft`, `ArrowUp`, `PageUp` → prev; `Home` → first; `End` → last.
- On load, parse `location.hash` with `/^#slide-(\d+)$/`; otherwise start at 1.
- Ignore navigation keys when the event target is an input, textarea, or select.
- Expose `window.VOYAQ_DECK` exactly as specified.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx playwright test e2e/presentation.spec.ts -g "keyboard|deep-links" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add public/presentation/index.html public/presentation/styles.css public/presentation/script.js e2e/presentation.spec.ts
git commit -m "feat: add presentation slide navigation"
```

---

### Task 4: Overview, help, notes, fullscreen, and touch

**Files:**
- Modify: `public/presentation/index.html`
- Modify: `public/presentation/styles.css`
- Modify: `public/presentation/script.js`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- `#overview` dialog with 16 buttons, each `data-goto="N"` and slide title.
- `#help` dialog listing keyboard shortcuts.
- `#notes` drawer populated from the active slide’s `data-notes`.
- `#fullscreen` button; `F` key toggles.
- `O` toggles overview; `?` toggles help; `N` toggles notes; `Esc` closes all.

- [ ] **Step 1: Write the failing overlay tests**

Append:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx playwright test e2e/presentation.spec.ts -g "overview|presenter" --project=chromium --reporter=line`  
Expected: FAIL.

- [ ] **Step 3: Add the overlays to HTML/CSS**

- `#overview` as a full-screen cream overlay with a 4×4 grid of buttons; each button shows the slide number, section, and title.
- `#help` as a centered brutal card with shortcut rows.
- `#notes` as a right-side drawer with a mono label and the active slide’s notes.
- `#fullscreen` button in the top bar.
- All overlays start hidden with the `hidden` attribute and `aria-hidden="true"`.
- Add visible `:focus-visible` outlines and enough contrast.

- [ ] **Step 4: Implement the overlays in JS**

- Toggle functions must update `hidden` and `aria-hidden`, and move focus into the overlay.
- Overview buttons call `goTo(N-1)` and close the overlay.
- `data-notes` on each slide feeds the notes drawer; if empty, show “No notes for this slide.”
- `F` calls `document.documentElement.requestFullscreen()` or `document.exitFullscreen()`; swallow rejected promises.
- Touch: record `touchstart` X/Y and `touchend` X/Y; horizontal delta > 50px advances/retreats; ignore vertical gestures.
- `Esc` closes overview/help/notes before anything else.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx playwright test e2e/presentation.spec.ts -g "overview|presenter" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add public/presentation e2e/presentation.spec.ts
git commit -m "feat: add presentation overview and presenter tools"
```

---

### Task 5: Capture real product screenshots

**Files:**
- Create: `scripts/capture-presentation-shots.mjs`
- Create: `public/presentation/assets/hero.png`
- Create: `public/presentation/assets/dashboard.png`
- Create: `public/presentation/assets/workspace.png`
- Create: `public/presentation/assets/hub-overview.png`
- Create: `public/presentation/assets/hub-map.png`
- Create: `public/presentation/assets/itinerary.png`
- Create: `public/presentation/assets/expenses.png`
- Create: `public/presentation/assets/mobile-hub.png`
- Create: `public/presentation/assets/demo-qr.svg`

**Interfaces:**
- Script reads `BASE_URL` (default `http://localhost:3000`) and writes PNGs to `public/presentation/assets/`.
- Mock user: `{ id: "mock-user-id", display_name: "Dhruva" }` in `localStorage.voyaq_dev_user`.
- Locked squad for hub/itinerary/expenses: id `test-squad-1`, name `Goa Crew`, 3 members, locked destination `Goa`, budget `15000`, dates `2026-08-15` → `2026-08-18`, invite code `goa-trip-abc`, status `booked`.
- Workspace squad: id `workspace-squad`, name `Goa Crew`, same members and destination, **no** `lockedBudget` or `lockedDates`, so the “Trip Ready” modal never opens.
- Expenses screenshot seeds `voyaq_expenses_test-squad-1` with three entries.

- [ ] **Step 1: Write the screenshot script**

The script must:

1. Launch Chromium.
2. Add an init script that seeds `voyaq_dev_user`, `voyaq_squads_v1`, and `voyaq_pending_mutations`.
3. Add a style tag to hide `nextjs-portal`, `[data-nextjs-dev-tools-button]`, and `#next-logo`.
4. Capture 1440×900 at `deviceScaleFactor: 2`:
   - `/` → `hero.png`
   - `/dashboard` → `dashboard.png`
   - `/workspace/workspace-squad` → `workspace.png` (no celebration modal)
   - `/trip/test-squad-1/hub` → wait for overview → `hub-overview.png`
   - click the `Map` tab → wait for `.leaflet-container` and tiles → `hub-map.png`
   - click `Itinerary` → wait for “AI ITINERARY” → `itinerary.png`
   - `/trip/test-squad-1/expenses` → `expenses.png`
5. Capture iPhone 13 viewport (`390×844`, `deviceScaleFactor: 3`) at `/trip/test-squad-1/hub` → `mobile-hub.png`.
6. Generate `demo-qr.svg` with the existing `qrcode` package for `https://voyaq.vercel.app`.
7. Close the browser and print each output path.

- [ ] **Step 2: Run the app and capture**

Run in one terminal: `npm run dev`  
Run in another: `node scripts/capture-presentation-shots.mjs`  
Expected: 8 PNG files and `demo-qr.svg` exist under `public/presentation/assets/`.

- [ ] **Step 3: Write the failing asset test**

Append:

```ts
test("serves every presentation asset", async ({ request }) => {
  const assets = [
    "hero.png", "dashboard.png", "workspace.png", "hub-overview.png",
    "hub-map.png", "itinerary.png", "expenses.png", "mobile-hub.png", "demo-qr.svg",
  ];
  for (const asset of assets) {
    const response = await request.get(`/presentation/assets/${asset}`);
    expect(response.status(), asset).toBe(200);
    expect((await response.body()).byteLength, asset).toBeGreaterThan(1000);
  }
});
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts -g "every presentation asset" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/capture-presentation-shots.mjs public/presentation/assets e2e/presentation.spec.ts
git commit -m "feat: capture presentation product screenshots"
```

---

### Task 6: Slides 1–4 — cover, gap, why now, insight

**Files:**
- Modify: `public/presentation/index.html`
- Modify: `public/presentation/styles.css`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- Uses `hero.png`, `dashboard.png`.
- Slide 1 heading: `Group travel, finally bookable.`
- Slide 2 heading: `Group travel still runs on screenshots and “maybe.”`
- Slide 3 heading: `The group travel layer is finally buildable.`
- Slide 4 heading: `Groups don’t fail at booking. They fail before it.`

- [ ] **Step 1: Write the failing content test**

```ts
test("renders the opening narrative", async ({ page }) => {
  await page.goto("/presentation");
  await expect(page.getByRole("heading", { name: /group travel, finally bookable/i })).toBeVisible();
  await page.locator("#next").click();
  await expect(page.getByRole("heading", { name: /screenshots and/i })).toBeVisible();
  await page.locator("#next").click();
  await expect(page.getByRole("heading", { name: /finally buildable/i })).toBeVisible();
  await page.locator("#next").click();
  await expect(page.getByRole("heading", { name: /fail before it/i })).toBeVisible();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test e2e/presentation.spec.ts -g "opening narrative" --project=chromium --reporter=line`  
Expected: FAIL — headings missing.

- [ ] **Step 3: Build slides 1–4**

Use the content in the spec. Requirements:

- Slide 1: mono eyebrow `AGENCY PARTNERSHIP · 2026`, headline, subhead, `hero.png` in a brutal browser frame, confidential footer.
- Slide 2: three failure cards — fragmented demand, decisions never converge, confidence arrives too late. Add a chat/chaos visual made from HTML cards, not a stock image.
- Slide 3: three shift cards — youth/group travel is under-digitised, agencies need direct qualified demand, AI + destination data make pre-trip intelligence scalable. Do not add unsourced numbers.
- Slide 4: funnel `Intent → Consensus → Confidence → Booking`, with the middle two highlighted in accent; supporting line “The booking is the last mile. The decision is the market.”

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts -g "opening narrative" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/presentation e2e/presentation.spec.ts
git commit -m "feat: build presentation opening slides"
```

---

### Task 7: Slides 5–8 — product, flow, intelligence, agency brief

**Files:**
- Modify: `public/presentation/index.html`
- Modify: `public/presentation/styles.css`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- Uses `dashboard.png`, `workspace.png`, `hub-overview.png`, `hub-map.png`, `itinerary.png`.
- Slide 5 heading: `One place for the decision, the destination, and the trip.`
- Slide 6 heading: `From “we should go somewhere” to a bookable brief.`
- Slide 7 heading: `Every traveller arrives informed — not anxious.`
- Slide 8 heading: `A qualified group, not another inquiry.`

- [ ] **Step 1: Write the failing content test**

```ts
test("renders the product and agency slides", async ({ page }) => {
  await page.goto("/presentation#slide-5");
  await expect(page.getByRole("heading", { name: /one place for the decision/i })).toBeVisible();
  await page.goto("/presentation#slide-6");
  await expect(page.getByRole("heading", { name: /bookable brief/i })).toBeVisible();
  await page.goto("/presentation#slide-7");
  await expect(page.getByRole("heading", { name: /arrives informed/i })).toBeVisible();
  await page.goto("/presentation#slide-8");
  await expect(page.getByRole("heading", { name: /qualified group/i })).toBeVisible();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test e2e/presentation.spec.ts -g "product and agency" --project=chromium --reporter=line`  
Expected: FAIL.

- [ ] **Step 3: Build slides 5–8**

- Slide 5: three pillars (Squad workspace, Destination intelligence, Trip command center) with overlapping screenshots.
- Slide 6: four-step timeline (Create/join → Decide → Lock → Hand off) with micro-copy and small product crops.
- Slide 7: 3×3 grid of modules (Weather, Safety, Food, Places, Map, Events, Transport, Budget, AI Tips), the hub screenshot, and the agency value strip. Fact strip: `15 destination modules · 26 Indian states of local intel · live in the product`.
- Slide 8: “Group Brief” card with destination, dates, group size, budget pp, locked decisions, readiness. Right side: six agency value bullets from the spec. Mark the example `ILLUSTRATIVE`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts -g "product and agency" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/presentation e2e/presentation.spec.ts
git commit -m "feat: build presentation product and agency slides"
```

---

### Task 8: Slides 9–12 — business model, moat, expansion, traction

**Files:**
- Modify: `public/presentation/index.html`
- Modify: `public/presentation/styles.css`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- Slide 9 heading: `Three ways this becomes revenue.`
- Slide 10 heading: `Own the decision layer, not the transaction.`
- Slide 11 heading: `India student groups are the wedge. Global group travel is the market.`
- Slide 12 heading: `The product is already built.`

- [ ] **Step 1: Write the failing content test**

```ts
test("renders the business and expansion slides", async ({ page }) => {
  await page.goto("/presentation#slide-9");
  await expect(page.getByRole("heading", { name: /three ways this becomes revenue/i })).toBeVisible();
  await page.goto("/presentation#slide-10");
  await expect(page.getByRole("heading", { name: /own the decision layer/i })).toBeVisible();
  await page.goto("/presentation#slide-11");
  await expect(page.getByRole("heading", { name: /india student groups are the wedge/i })).toBeVisible();
  await page.goto("/presentation#slide-12");
  await expect(page.getByRole("heading", { name: /already built/i })).toBeVisible();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test e2e/presentation.spec.ts -g "business and expansion" --project=chromium --reporter=line`  
Expected: FAIL.

- [ ] **Step 3: Build slides 9–12**

- Slide 9: three revenue cards (Referral/commission, White-label SaaS, Per-trip platform fee). Copy must say “commercial terms to be agreed”; no percentages or amounts. Footer: data/insights as a fourth layer.
- Slide 10: three moats (group-intent graph, destination intelligence, agency distribution) plus “Transactions are commoditised. Decisions are not.”
- Slide 11: three columns — Live today / Next / Later. India-first; no global scale claims.
- Slide 12: verifiable product facts only — live deployed product, realtime sync, offline PWA, expense settlement, AI itinerary/tips/budget allocator, 175 automated tests. Footnote: `Current stage: live product, pre-revenue, India-first.`

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts -g "business and expansion" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/presentation e2e/presentation.spec.ts
git commit -m "feat: build presentation business and expansion slides"
```

---

### Task 9: Slides 13–16 — roadmap, founder, ask, close

**Files:**
- Modify: `public/presentation/index.html`
- Modify: `public/presentation/styles.css`
- Modify: `public/presentation/script.js`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- Slide 13 heading: `A 90-day pilot, then a repeatable agency layer.`
- Slide 14 heading: `Built by someone who has shipped the hard parts.`
- Slide 15 heading: `Start with a pilot. Scale with investment. Exit with acquisition.`
- Slide 16 heading: `Let’s make group travel bookable.`
- Contact: `Dhruva V`, `dhruvav0308@gmail.com`, `https://www.linkedin.com/in/dhruva-vura/`.
- `demo-qr.svg` links to `https://voyaq.vercel.app`.

- [ ] **Step 1: Write the failing content test**

```ts
test("renders the closing and ask slides", async ({ page }) => {
  await page.goto("/presentation#slide-13");
  await expect(page.getByRole("heading", { name: /90-day pilot/i })).toBeVisible();
  await page.goto("/presentation#slide-14");
  await expect(page.getByRole("heading", { name: /shipped the hard parts/i })).toBeVisible();
  await expect(page.locator("#slide-14").getByText("Dhruva V")).toBeVisible();
  await page.goto("/presentation#slide-15");
  await expect(page.getByRole("heading", { name: /start with a pilot/i })).toBeVisible();
  await page.goto("/presentation#slide-16");
  await expect(page.getByRole("heading", { name: /let’s make group travel bookable/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /dhruvav0308@gmail.com/i })).toHaveAttribute("href", "mailto:dhruvav0308@gmail.com");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test e2e/presentation.spec.ts -g "closing and ask" --project=chromium --reporter=line`  
Expected: FAIL.

- [ ] **Step 3: Build slides 13–16**

- Slide 13: three-phase roadmap (0–90 days, 3–6 months, 6–12 months) with success metrics. No dates beyond the phases.
- Slide 14: single founder card — Dhruva V, Founder. One line: “Building VOYAQ end-to-end — product, engineering, and partnerships.” No invented advisors.
- Slide 15: three ask cards — Pilot partnership (Goa example labelled illustrative), Strategic investment (use of funds; amount to be discussed), Acquisition option (earn-out/ROFR; terms to be discussed). Do not add numbers.
- Slide 16: headline, contact block, `demo-qr.svg`, live demo link, footer.
- Add `data-notes` for every slide; slide 16 notes should remind the presenter to open the live demo.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test e2e/presentation.spec.ts -g "closing and ask" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/presentation e2e/presentation.spec.ts
git commit -m "feat: build presentation roadmap and ask slides"
```

---

### Task 10: Responsive document mode, print, accessibility

**Files:**
- Modify: `public/presentation/styles.css`
- Modify: `public/presentation/script.js`
- Modify: `e2e/presentation.spec.ts`

**Interfaces:**
- `body[data-mode="document"]` is set when `matchMedia("(max-width: 900px), (orientation: portrait)")` matches.
- In document mode, all slides are visible in normal flow, navigation chrome is hidden, and the active slide is tracked for the progress bar only.
- Print shows all 16 slides as separate pages.

- [ ] **Step 1: Write the failing responsive/print tests**

Append:

```ts
test("has no horizontal overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/presentation");
  await expect(page.locator(".slide")).toHaveCount(16);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("prints all slides", async ({ page }) => {
  await page.goto("/presentation");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".slide:visible")).toHaveCount(16);
});

test("has no critical accessibility violations", async ({ page }) => {
  await page.goto("/presentation");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "critical")).toEqual([]);
});
```

Add `import AxeBuilder from "@axe-core/playwright";` at the top of the spec.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx playwright test e2e/presentation.spec.ts -g "mobile|prints all|critical" --project=chromium --reporter=line`  
Expected: FAIL.

- [ ] **Step 3: Implement responsive and print CSS**

- `@media (max-width: 900px), (orientation: portrait)`: body overflow auto; `.slide` position relative, min-height 100svh, display flex, opacity 1; hide `#prev`, `#next`, `#slide-counter`, `.deck-topbar`; keep a slim progress bar at top.
- Reduce display sizes with `clamp()`; stack multi-column grids; allow long cards to flow.
- `@media print`: `@page { size: 13.333in 7.5in; margin: 0; }`; show all `.slide` with `display:flex !important; position:relative; opacity:1; page-break-after: always;`; hide all chrome, overlays, notes, and buttons; `print-color-adjust: exact`.
- Ensure every slide has `break-inside: avoid`.

- [ ] **Step 4: Implement document-mode JS**

- Use `matchMedia` and a listener to set `body.dataset.mode`.
- In document mode, remove `inert` from all slides and observe the active slide with `IntersectionObserver` to update the progress bar; do not intercept arrow keys for slide changes (allow normal scrolling), except Home/End.
- In presentation mode, restore `inert` and keyboard navigation.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx playwright test e2e/presentation.spec.ts -g "mobile|prints all|critical" --project=chromium --reporter=line`  
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add public/presentation/styles.css public/presentation/script.js e2e/presentation.spec.ts
git commit -m "feat: make presentation responsive, printable, and accessible"
```

---

### Task 11: Final QA and production verification

**Files:**
- Modify: `docs/superpowers/specs/2026-11-14-voyaq-agency-presentation-design.md` only if a decision changed.
- No app code.

- [ ] **Step 1: Run the complete unit and type checks**

Run:

```bash
npm run typecheck
npm run lint
npm test
```

Expected: all pass.

- [ ] **Step 2: Run the presentation E2E suite**

Run: `npx playwright test e2e/presentation.spec.ts --project=chromium --reporter=line`  
Expected: all tests pass.

- [ ] **Step 3: Run the production build**

Run: `npm run build`  
Expected: build succeeds.

- [ ] **Step 4: Verify the production route**

Run `npm run start -- -p 3010`, then:

```bash
curl -I http://localhost:3010/presentation
curl -s http://localhost:3010/presentation | Select-String "noindex"
curl -s http://localhost:3010/robots.txt
```

Expected: `/presentation` returns 200 (not 307), the meta contains `noindex, nofollow`, and robots disallows `/presentation`.

- [ ] **Step 5: Verify offline presentation**

Open `public/presentation/index.html` directly from disk. Expected: fonts, layout, navigation, screenshots, and QR all render without a server or network. (The live-demo link may be unavailable offline; that is expected.)

- [ ] **Step 6: Verify print**

Open the deck in Chrome, Print → Save as PDF, background graphics on. Expected: 16 pages, 16:9, no nav chrome, all content visible.

- [ ] **Step 7: Commit final fixes**

```bash
git add public/presentation e2e/presentation.spec.ts next.config.mjs src/proxy.ts src/app/robots.ts scripts docs/superpowers
git commit -m "chore: finalize agency presentation deck"
```

---

## Self-Review

- **Spec coverage:** every slide, the routing, offline fonts, screenshots, print, mobile, noindex, team/contact, and commercial constraints have an owning task.
- **Placeholder scan:** no TBD implementation steps; the only intentionally open business terms are labelled “to be agreed” in the deck copy.
- **Type consistency:** `window.VOYAQ_DECK`, `data-slide`, `data-section`, `data-notes`, `#slide-counter`, `#progress`, `#overview`, `#help`, `#notes` are defined once and reused consistently.
- **Review focus coverage:** routing test (Task 1), font test (Task 2), print test (Task 10), mobile test (Task 10), commercial copy constraint (Tasks 8–9).
