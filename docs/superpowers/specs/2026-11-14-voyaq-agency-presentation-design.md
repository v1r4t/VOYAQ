# VOYAQ Agency Presentation — Design

**Date:** 2026-11-14  
**Status:** Draft for approval  
**Audience:** Global travel agencies, group tour operators, OTAs, DMCs, and strategic investors/acquirers  
**Purpose:** Pitch VOYAQ as the group-travel consensus and pre-trip intelligence layer, with a three-track commercial ask: pilot partnership, strategic investment, acquisition option.

---

## 1. Intent

Agencies do not buy “less group-chat chaos.” They buy qualified group demand, higher conversion, lower servicing cost, larger group bookings, and a lower-risk customer.

VOYAQ should be positioned as:

> **The operating layer for group travel — turning scattered group intent into confirmed, budget-aligned, date-locked trips with pre-trip intelligence that makes every traveller ready to go.**

The narrative uses Indian student groups as the live beachhead, then expands to global youth and group travel through agency distribution.

Success means an agency executive can answer three questions after the deck:

1. What is the problem, and why is it expensive for us?
2. What exactly does VOYAQ hand us that we cannot get today?
3. What is the smallest next step — pilot, investment, or acquisition conversation?

---

## 2. Goals

- A polished, agency-grade 16-slide presentation website in the existing VOYAQ visual language.
- A shareable link at `https://voyaq.vercel.app/presentation`.
- A portable copy that can be opened offline and printed to PDF.
- Real product screenshots, not generic stock imagery.
- A clear commercial ladder: **pilot → strategic investment → acquisition option**.
- Desktop-first 16:9 presentation, with a readable mobile “document mode.”

## 3. Non-goals

- No fabricated traction, revenue, user counts, or agency logos.
- No live Supabase calls, auth, or database dependency in the deck.
- No CMS, analytics, or backend.
- No changes to the main app’s visual system or product UI.
- Not a full data room or financial model; those are follow-up materials.

## 4. Anti-goals

- A generic startup pitch deck that could belong to any travel app.
- A feature tour with no agency economics.
- Overclaiming global scale when the live product is India-first.
- A deck that cannot be presented without internet access.

---

## 5. Constraints

- Static HTML/CSS/JS; no build step required to open the deck.
- Served from `public/presentation/` at `/presentation` via a Next rewrite, and made public in `src/proxy.ts`.
- Self-hosted WOFF2 fonts in `assets/fonts/` so the deck looks correct offline.
- `noindex, nofollow`; not linked from the sitemap or main navigation.
- Use the existing VOYAQ palette, typography, borders, shadows, and card language from `globals.css` and `tailwind.config.ts`.
- Product screenshots must come from the real running app with mock data.
- Works at 1440×900 and 1920×1080; prints to 16:9 PDF pages.
- Keyboard, touch, and reduced-motion support.
- No external JavaScript dependencies.

---

## 6. Approaches Considered

### A. Static presentation site in `public/presentation/` — chosen

`index.html`, `styles.css`, `script.js`, and `assets/`. Served at `/presentation`, portable, offline-friendly, no React dependency, full control over print and presentation behavior.

Trade-off: duplicates the design tokens in a standalone stylesheet. Acceptable because the deck must remain portable and independently presentable.

### B. Next.js `/presentation` route

Would reuse the site’s fonts and tokens directly, but is tied to the app build, needs a public route in `proxy.ts`, and is clumsy to open offline or send as a standalone artifact.

### C. Single self-contained HTML file

Easiest to email, but screenshots must be base64-embedded, the file becomes large, and future edits are painful.

**Decision:** Option A.

---

## 7. Narrative and Slide Outline

### Slide 1 — Cover
- Eyebrow: `AGENCY PARTNERSHIP · 2026`
- Headline: **Group travel, finally bookable.**
- Subhead: “VOYAQ turns scattered group intent into confirmed, budget-aligned, date-locked trips — with pre-trip intelligence that makes every traveller ready to go.”
- Visual: a framed product screenshot (dashboard/workspace) in a brutal card.
- Footer: `Confidential — prepared for agency partners`.

### Slide 2 — The gap
- Headline: **Group travel still runs on screenshots and “maybe.”**
- Three failure cards:
  - **Demand is fragmented** — interest lives across chats, spreadsheets, and DMs.
  - **Decisions never converge** — destination, budget, and dates are negotiated in parallel.
  - **Confidence arrives too late** — travellers discover costs, weather, safety, and logistics after committing.
- Visual: a chat/chaos mock collage, not a stock photo.

### Slide 3 — Why now
- Headline: **The group travel layer is finally buildable.**
- Three shifts:
  - Youth and group travel is a large, under-digitised segment.
  - Agencies need direct, qualified demand as acquisition costs rise.
  - AI + destination data make pre-trip intelligence cheap enough to deliver at scale.
- Footnoted, verified market stats only. If a stat cannot be sourced, use qualitative framing and label it as a working assumption.

### Slide 4 — The insight
- Headline: **Groups don’t fail at booking. They fail before it.**
- Funnel: `Intent → Consensus → Confidence → Booking`
- Highlight the middle: VOYAQ owns consensus and confidence.
- Supporting line: “The booking is the last mile. The decision is the market.”

### Slide 5 — The product
- Headline: **One place for the decision, the destination, and the trip.**
- Three pillars:
  - **Squad workspace** — vote, budget, dates, polls, realtime sync.
  - **Destination intelligence** — weather, safety, food, places, map, events, transport, budget, AI tips.
  - **Trip command center** — itinerary, expenses, settlement, PDF export, offline PWA.
- Visual: three overlapping product screenshots.

### Slide 6 — How it works
- Headline: **From “we should go somewhere” to a bookable brief.**
- Four-step horizontal timeline:
  1. **Create or join** — one link, no spreadsheet.
  2. **Decide together** — destination, budget, dates, polls.
  3. **Lock the trip** — consensus becomes a fixed plan.
  4. **Hand off to an agency** — qualified group, ready to book.
- Visual: timeline with product micro-screens.

### Slide 7 — Pre-trip intelligence
- Headline: **Every traveller arrives informed — not anxious.**
- Grid of nine modules: Weather, Safety, Food, Places, Map, Events, Transport, Budget, AI Tips.
- Product screenshot of the destination hub.
- Agency value strip: fewer cancellations, fewer support tickets, better upsell, higher traveller confidence.
- Fact strip: 15 destination modules · 26 Indian states of local intel · live in the product.

### Slide 8 — What lands on the agency’s desk
- Headline: **A qualified group, not another inquiry.**
- Left: a “Group Brief” card:
  - Destination, dates, group size, budget per person
  - Locked decisions, split preferences, readiness score
  - Traveller preparation status
- Right: agency value list:
  - Lower CAC and shorter sales cycle
  - Higher conversion with pre-aligned groups
  - Less coordination and support load
  - Attach-rate upside: stay, transport, experiences
  - Destination demand data
  - White-label and API options

### Slide 9 — Business model
- Headline: **Three ways this becomes revenue.**
- Cards:
  - **Referral / commission** — per confirmed group.
  - **White-label SaaS** — per agency, branch, or season.
  - **Per-trip platform fee** — charged to the agency or traveller.
- Footer: “Data and insights become a fourth layer once group volume is established.”
- Clearly label all figures as pilot hypotheses, not actuals.

### Slide 10 — Moat
- Headline: **Own the decision layer, not the transaction.**
- Three moats:
  - **Group-intent graph** — destination, budget, date, and preference signals from real squads.
  - **Destination intelligence** — structured pre-trip content across states and categories.
  - **Agency distribution** — white-label/API relationships that make VOYAQ the handoff layer.
- Line: “Transactions are commoditised. Decisions are not.”

### Slide 11 — Wedge → expansion
- Headline: **India student groups are the wedge. Global group travel is the market.**
- Three columns:
  - **Live today** — India-first student squads, destination intelligence, live product.
  - **Next** — agency pilots, white-label, booking handoff, more destinations.
  - **Later** — global youth and group travel, API distribution, demand data.
- Visual: route-line map or arrow timeline from India outward.

### Slide 12 — Traction and product depth
- Headline: **The product is already built.**
- Honest, verifiable facts only:
  - Live deployed product
  - Realtime squad sync
  - Offline PWA
  - Expense splitting and settlement
  - AI itinerary, tips, and budget allocator
  - 175 automated tests
- No user, revenue, or booking claims unless supplied.
- Footnote: “Current stage: live product, pre-revenue, India-first.”

### Slide 13 — Roadmap
- Headline: **A 90-day pilot, then a repeatable agency layer.**
- Three phases:
  - **0–90 days** — one agency, one destination/season, success metrics.
  - **3–6 months** — white-label workspace, booking handoff, API surface.
  - **6–12 months** — multi-destination, multi-agency, global expansion.
- Success metrics per phase: qualified groups, conversion, support hours saved, attach rate, repeat rate.

### Slide 14 — Team and why us
- Headline: **Built by someone who has shipped the hard parts.**
- One compact founder profile:
  - **Dhruva V** — Founder
  - Short line on product/engineering/partnership ownership (to be supplied; keep to one sentence).
- No invented co-founders or advisors.

### Slide 15 — The ask
- Headline: **Start with a pilot. Scale with investment. Exit with acquisition.**
- Three cards:
  - **Pilot partnership** — one route/season, 90 days, defined success metrics. Working example: student travel specialist / group tour operator, Goa weekend, 8 travellers, 3 days, ₹15,000 pp (clearly labelled illustrative).
  - **Strategic investment** — use of funds: agency integrations, destination coverage, growth, compliance. Amount to be discussed; no invented figure.
  - **Acquisition option** — earn-out or right of first refusal tied to pilot performance. Terms to be discussed; no invented figure.
- Line: “We are looking for one agency partner to prove the model with us.”

### Slide 16 — Close
- Headline: **Let’s make group travel bookable.**
- Contact block:
  - **Dhruva V** — Founder
  - `dhruvav0308@gmail.com`
  - [LinkedIn](https://www.linkedin.com/in/dhruva-vura/)
- QR code to `https://voyaq.vercel.app`.
- Footer: `VOYAQ · Group travel, finally bookable.`

---

## 8. Visual System

### Palette

- Surface: `#F5F0EB`
- Surface alt: `#EDE6DF`
- Card: `#FFFFFF`
- Ink: `#2D2A24`
- Ink light: `#5C554A`
- Accent: `#A8512E`
- Accent light: `#C96A45`
- Peach: `#F0D5C9`
- Clay: `#C4A99A`
- Success: `#4A7C59`
- Warning: `#C49B3C`
- Error: `#B84A4A`

### Typography

- Display: **Syne**, 700–800, uppercase, tight tracking.
- Body: **Space Grotesk**, 400–600.
- Labels/data: **JetBrains Mono**, 500–700, uppercase, wide tracking.
- Self-host WOFF2 files in `assets/fonts/`; no network dependency when presenting offline.

### Components

- 2px ink borders, 8px radius, hard offset shadows (4–8px), white cards.
- Section labels in mono with a small accent dot.
- Large slide numbers in the corner.
- Accent underline/highlight blocks, not gradients.
- Background: cream with subtle dot grid and radial glows; no stock photography.
- Screenshots inside brutal card frames with a thin browser chrome and URL label.

### Slide Chrome

- Top-left: `VOYAQ / AGENCY PARTNERSHIP`
- Top-right: slide number `03 / 16`
- Bottom: thin progress bar and section name.
- Bottom-right hint: `← → to navigate`.

---

## 9. Interaction Model

- `→`, `↓`, `Space`, `PageDown`: next slide.
- `←`, `↑`, `PageUp`: previous slide.
- `Home` / `End`: first / last slide.
- `F`: fullscreen.
- `O`: overview grid.
- `?`: keyboard help.
- `N`: presenter notes drawer.
- Click/tap zones and touch swipe.
- Hash routing: `#slide-7` deep links and restores on load.
- `Esc`: close overview/help/notes.
- On mobile/portrait: switch to “document mode,” stack slides vertically, hide presentation chrome, keep section navigation.
- Respect `prefers-reduced-motion`: no transitions, no parallax, no auto-advance.

---

## 10. Print / PDF

- `@page { size: 20in 11.25in; margin: 0; }` (16:9 at 1920×1080 CSS pixels).
- Each slide is a page break and exactly one page tall.
- Hide navigation, progress, help, and notes.
- Ensure background colors and borders print consistently (`print-color-adjust: exact`).
- Test with Chrome “Save as PDF” before delivery; the generated PDF must contain exactly 16 pages.

---

## 11. File Structure

```text
public/presentation/
├── index.html
├── styles.css
├── script.js
└── assets/
    ├── fonts/
    ├── hero.webp
    ├── dashboard.webp
    ├── workspace.webp
    ├── hub-overview.webp
    ├── hub-map.webp
    ├── itinerary.webp
    ├── expenses.webp
    └── mobile-hub.webp
```

Routing:

- Add `/presentation` to `PUBLIC_ROUTES` and allow `/presentation/*` in `src/proxy.ts`.
- Redirect `/presentation` to `/presentation/index.html` so relative asset paths resolve both online and from disk.
- Add `noindex, nofollow` metadata in the deck’s `<head>` and add `/presentation` to the robots disallow list.
- Do not add it to `sitemap.ts`.

Optional helper:

```text
scripts/capture-presentation-shots.mjs
```

The helper starts from a local dev server, injects mock data, hides Next.js dev tools, and captures the screenshots at 2× scale. It is a development tool, not part of the deck runtime.

---

## 12. Screenshot Plan

- Use the real VOYAQ app at 1440×900 or 1600×1000, device scale factor 2.
- Use mock data only; no real user names, emails, or squads.
- Hide Next.js dev tools and the dev badge.
- Screens:
  1. Landing hero
  2. Dashboard with one squad
  3. Workspace with tabs and invite card
  4. Destination hub — Overview
  5. Destination hub — Map
  6. Itinerary
  7. Expenses / settlement
  8. Mobile hub or workspace
- Compress to WebP (2200px wide, quality 82) to keep the deck under ~5 MB total.

---

## 13. Acceptance Criteria

- Opens locally with no server and no console errors.
- Served correctly at `/presentation` on Vercel after deploy.
- Looks correct offline, including self-hosted typography.
- 16 slides, all content present, no lorem ipsum.
- Keyboard, touch, overview, help, and notes all work.
- Print produces 16 clean 16:9 pages.
- Mobile document mode is readable without horizontal scroll.
- Visual language matches the live VOYAQ site: palette, fonts, borders, shadows, cards.
- No fabricated metrics; all market stats have a visible source or are labelled as assumptions.
- Contact/team placeholders are clearly marked if real details are not supplied.

---

## 14. Open Items

- One-line founder bio for slide 14 (product/engineering/partnership ownership).
- Approved commission %, platform fee, pilot targets, investment amount, or earn-out range for slides 9/13/15. Until supplied, keep the economics qualitative and label the Goa example as illustrative.
- Any real traction, pilot, or agency data to include.
- Whether to include a phone number on the closing slide (email + LinkedIn are supplied).
- Market stats to cite on slide 3 (verify sources during build).

---

## 15. Risks

- **Overclaiming:** the deck must separate live India product from global ambition.
- **Generic agency pitch:** every slide should tie back to agency economics, not just product features.
- **Screenshot drift:** if the product UI changes, regenerate screenshots with the helper.
- **Placeholder contact/team details:** must be filled before the deck is sent externally.
- **Print fidelity:** verify backgrounds and borders in Chrome PDF export.
