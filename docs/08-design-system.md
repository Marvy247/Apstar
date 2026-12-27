# 08 · Design system and brand

**Status:** ✅ frozen · **Owner:** design · **Depends on:** nothing · **Consumed by:** `07-frontend-spec.md`

Apstar should look like a desk at a serious institution that happens to run on a public chain — not a crypto casino and
not a generic SaaS template. Dark, precise, numeric, calm. One accent per view. No confetti.

> This is a new app (Tailwind 4). `dashboard/` is a **reference** for layout and component shape only; do not import its
> Tailwind 3 config or copy its brand.

---

## 1. Brand

| Element | Specification |
| --- | --- |
| Name | **Apstar** — always capital A, one word, never "ApStar" or "APSTAR" in prose. The ticker-style `APSTAR` is allowed only in monospace contexts (env vars, CLI aliases). |
| Tagline | **Finance the Treasuries you already hold.** |
| Descriptor | "Compliance-aware term repo for tokenized Treasuries on Stellar." |
| Personality | Institutional, exact, quietly confident, transparent about limits |
| Not | Hype, moon/rocket imagery, neon gradients everywhere, glassmorphism as a default, meme tone |
| Voice | Active, short sentences, numbers first, no exclamation marks, no emoji in product UI |

### 1.1 The mark

A rounded-square tile containing an **orbital arc rising to a four-point star** at its apoapsis. The star is the product
(the position of maximum leverage); the arc is the path that gets there.

```
┌──────────────┐        tile: 64×64, radius 16
│        ✦     │        arc: 3.5px stroke, gradient sky→cyan, 200° sweep
│    ╱         │        star: 4-point, filled #FBBF24, optical centre at (44,20)
│  ╱           │        tile fill: #0B1220 with a 1px inner border rgba(255,255,255,0.10)
│              │
└──────────────┘
```

Rules:

- Minimum size 20 px (favicon uses the star only, no tile).
- Clear space = 25% of tile width on all sides.
- On light backgrounds (docs, slide decks), invert: tile `#0B1220`, star `#FBBF24`, arc `#0EA5E9`.
- Never stretch, rotate, outline, or place the mark on a busy photo.
- Files to produce: `dashboard/public/brand/mark.svg`, `mark-light.svg`, `wordmark.svg`, `favicon.svg`, `og.png`
  (1200×630), `apple-touch-icon.png` (180×180).

### 1.2 Wordmark

"Apstar" in Geist SemiBold (600), `letter-spacing: -0.03em`, sentence case. Mark + wordmark lockup: mark 32 px, 10 px
gap, baseline aligned to the wordmark's x-height centre.

### 1.3 Open Graph card (1200×630)

```
Canvas #050B18
Top-left: mark 56 + wordmark 28
H1 (64/1.05, #E6EDF7): "Finance the Treasuries you already hold."
Sub (22/1.4, #94A3B8): "Compliance-aware term repo for tokenized Treasuries — atomic DvP in ~5 seconds on Stellar."
Bottom row (mono 16, #38BDF8): "$6B+ RWA on Stellar   ·   0.1% put to work   ·   No liquidators"
Bottom-right: "Stellar Hacks: Full Orbit" (14, #7A8AA0)
```

---

## 2. Colour

Dark-only for the hackathon build (a light theme is P2). All values are sRGB hex; the ratios below are computed against
the canvas and are WCAG 2.1 values you can rely on.

### 2.1 Tokens

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `canvas` | `#050B18` | Page background | — |
| `surface` | `#0B1220` | Cards, panels | text 15.89:1 |
| `surface-2` | `#111A2C` | Hover, inputs, table header | text 14.75:1 |
| `surface-3` | `#16213A` | Selected row, pressed | — |
| `line` | `rgba(255,255,255,0.08)` | Default borders, dividers | — |
| `line-strong` | `rgba(255,255,255,0.14)` | Focused inputs, selected cards | — |
| `ink` | `#E6EDF7` | Primary text | **16.69:1** on canvas |
| `muted` | `#94A3B8` | Secondary text, labels | **7.67:1** |
| `faint` | `#7A8AA0` | Tertiary text, timestamps | **5.59:1** (do not go lighter) |
| `primary` | `#38BDF8` | Links, primary accents, chart line | **9.18:1** |
| `primary-strong` | `#0EA5E9` | Hover/gradient end | use dark text |
| `on-primary` | `#0F172A` | Text on primary fills | **8.33:1** |
| `accent` | `#FBBF24` | Winner/star, rate highlights, "action needed" | **11.78:1** |
| `success` | `#34D399` | Healthy, authorized, verified | **10.23:1** |
| `warning` | `#FBBF24` | Stale, margin warning | 11.78:1 |
| `danger` | `#FB7185` | Failed, unauthorized, default | **7.31:1** |
| `info` | `#A78BFA` | Roll/informational, secondary series | **7.23:1** |

Rules:

- Never white text on `primary` (2.77:1). Primary buttons use `on-primary`.
- `faint` is for ≥14 px only and never for an action label.
- Status must be conveyed by **text + colour**, never colour alone.
- Maximum one gradient per screen (hero or one card).

### 2.2 Gradients

```css
--gradient-hero: radial-gradient(1200px 600px at 20% -10%, rgba(56,189,248,0.14), transparent 60%),
                 radial-gradient(900px 500px at 90% 10%, rgba(251,191,36,0.06), transparent 55%);
--gradient-tile: linear-gradient(135deg, #0B1220 0%, #111A2C 100%);
--gradient-cta: linear-gradient(135deg, #38BDF8 0%, #22D3EE 100%);
```

---

## 3. Typography

Fonts: **Geist Sans** (UI) and **Geist Mono** (amounts, hashes, addresses, code) via the `geist` npm package
(`GeistSans` / `GeistMono`), self-hosted so the build never depends on Google Fonts.
Fallbacks: `ui-sans-serif, system-ui, sans-serif` / `ui-monospace, SFMono-Regular, monospace`.

| Role | Size / line-height | Weight | Tracking | Use |
| --- | --- | --- | --- | --- |
| Display | `clamp(40px, 6vw, 64px)` / 1.02 | 600 | -0.035em | Landing H1 only |
| H1 | 32 / 1.15 | 600 | -0.025em | Page titles |
| H2 | 24 / 1.25 | 600 | -0.02em | Section titles |
| H3 | 18 / 1.35 | 600 | -0.01em | Card titles |
| Body | 15 / 1.6 | 400 | 0 | Default |
| Body strong | 15 / 1.6 | 500 | 0 | Emphasis |
| Small | 13 / 1.5 | 400 | 0 | Helper text |
| Micro | 11 / 1.4 | 500 | 0.06em uppercase | Labels, table headers |
| Mono | 13–15 / 1.5 | 400/500 | 0 | Amounts, hashes |
| Stat | 32–48 / 1.0 | 600 | -0.03em | KPI tiles (tabular) |

Rules:

- Amounts use `font-variant-numeric: tabular-nums` and mono.
- Headings use `text-wrap: balance`; paragraphs `text-wrap: pretty`.
- No more than three type sizes in one card.
- Uppercase micro labels are for column headers and eyebrow labels only, never for sentences.

---

## 4. Space, layout, shape

| Token | Value | Use |
| --- | --- | --- |
| `space-1` … `space-12` | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 px | Everything |
| Container | `max-width: 1280px`, gutters 24 px (16 px < 640) | Page |
| Grid | 12 columns, 24 px gap | Marketing + dashboards |
| Card padding | 20 px (24 px on ≥ md) | Panels |
| Radius | `8px` inputs/badges, `12px` buttons, `16px` cards, `20px` dialogs, `999px` pills | — |
| Border | 1 px `line`; `line-strong` on focus/selected | — |
| Shadow | `0 1px 0 rgba(255,255,255,0.04) inset`, `0 24px 60px -24px rgba(0,0,0,0.7)` for dialogs | Subtle |
| Z-index | base 0, sticky 10, dropdown 20, overlay 30, dialog 40, toast 50 | — |

Layout patterns:

- **App pages:** max 1280, 12-col grid; KPI row `4 × 3 cols` (2 cols on tablet, 2×2 on mobile).
- **Trade detail:** 8 / 4 split; action panel sticky at `top: 88px`.
- **Tables:** header 40 px, rows 56 px (64 px when two-line), no zebra; hover `surface-2`; selected `surface-3` with a
  2 px `primary` left border.
- **Density:** comfortable by default, no compact mode.

---

## 5. Components

### 5.1 Buttons

| Variant | Fill | Text | Border | Use |
| --- | --- | --- | --- | --- |
| Primary | `primary` (gradient allowed) | `on-primary` | none | One per screen: Open repo / Post offer / Sign & submit |
| Secondary | `surface-2` | `ink` | `line-strong` | Cancel-adjacent, secondary actions |
| Ghost | transparent | `muted` → `ink` on hover | none | Row actions, icon buttons |
| Danger | transparent | `danger` | `rgba(251,113,133,0.35)` | Deauthorize, claim default |
| Link | none | `primary` | none | Inline navigation |

Sizes: `sm` 32 px, `md` 40 px, `lg` 48 px (hero/dialog primary). Radius 12 px. Icon gap 8 px. Loading: spinner replaces
the leading icon, label becomes "Signing…" / "Submitting…". Disabled: `opacity 0.45`, `cursor: not-allowed`, and a
`title` explaining why.

### 5.2 Inputs

Height 44 px, radius 8 px, background `surface-2`, border `line`, focus `line-strong` + 2 px `primary` ring at 40%
opacity. Label above (13 px, `muted`), helper below (12 px, `faint`), error below (12 px, `danger`, with icon). Amount
inputs: mono, right-aligned, with a token suffix chip and a "Max" ghost button. Percent inputs: two decimals, converted
to bps on submit.

### 5.3 Status badges

Pill, 24 px, 11 px uppercase micro text, 1 px border, 8% tinted fill:

| Status | Text | Colour |
| --- | --- | --- |
| `Open` | OPEN | `success` |
| `MarginCalled` | MARGIN CALL | `warning` |
| `Closed` | CLOSED | `muted` |
| `Defaulted` | DEFAULTED | `danger` |
| `Filled` / `Cancelled` | FILLED / CANCELLED | `muted` |
| `Hold` | HELD | `info` |
| `Paused` | PAUSED | `danger` |

### 5.4 KPI tile

Label (micro, muted) · value (stat, tabular) · delta or hint (small, faint) · optional sparkline (mono, no axes). One
accent per tile; the hero KPI may use a subtle gradient and a 1 px `primary` border at 20% opacity.

### 5.5 Table

Sticky header (`surface`, 40 px, micro uppercase, `muted`). Sortable headers show `↑/↓` and set `aria-sort`. Numeric
columns right-aligned. Row actions appear on hover and on focus-within; on touch, always visible. Empty state inside the
table body, centred, with one CTA.

### 5.6 Dialogs and sheets

Radix Dialog. Overlay `rgba(5,11,24,0.72)` + 4 px blur. Panel `surface`, 1 px `line-strong`, radius 20 px, max-width
560 px (720 px for the open-repo dialog), padding 24 px. Header: title 20/600 + one-line description + close icon.
Footer: right-aligned buttons, primary last. On mobile: full-width bottom sheet with a drag handle, safe-area padding.

### 5.7 Ratio gauge

Semi-circular arc, 160×90 px: track `surface-3`, threshold tick at `maintenance`, progress in `success` when healthy,
`warning` within 2% of the threshold, `danger` below. Centre: ratio in 24/600 mono + `%`; caption "of required 101%".
Never animate the needle on load (reduced-motion and readability).

### 5.8 Event timeline

Vertical line `line`, nodes 10 px (`primary` for trades, `warning` for margin, `danger` for default, `info` for holds).
Each item: kind (body strong), relative time (small muted), tx hash mono link, payload in a disclosure. Newest first.
Hovering a node highlights the row.

### 5.9 Banners

Full-width inside the content area, 44 px, 12 px radius, icon + text + optional action. `info` for freshness, `warning`
for stale data, `danger` for wrong network or RPC down. Never dismissible if it disables actions.

### 5.10 Empty states

Icon (lucide, 20, muted) · title (15/600) · one sentence · one CTA. Never illustrations of people or rockets.

### 5.11 Toasts

Bottom-right, 360 px, `surface`, 1 px `line-strong`, 12 px radius, 4 s default. Success: check icon + "Offer posted" +
hash link. Error: alert icon + human message + "Details". Never stack more than 3; never toast something already shown
in a dialog.

### 5.12 Skeletons

`surface-2` blocks with a 1.6 s shimmer at 6% opacity, matching the final layout's dimensions. No spinners on
page-level loads; spinners only inside buttons.

---

## 6. Data visualisation

- **NAV history:** line chart, 2 px stroke `primary`, 10% area fill fading to transparent, axis labels `faint` 11 px,
  grid lines `line`. One annotation line at `nav_open` (dashed, 1 px `accent`) with a label. Hover crosshair shows
  price + timestamp + age. No legends when there is one series.
- **Rate by term (optional):** horizontal bars sorted by term, `primary` with 40% opacity; value labels at the end.
- **Ratio gauge:** §5.7.
- **Charts never lie:** no smoothing that changes values, no truncated y-axis for NAV (start at a rounded value near the
  data, and label it), no pie charts, no 3D.
- **Accessibility:** every chart is followed by a `<details>` table of the same data; colours also encoded by shape or
  label.
- **Empty charts:** "No NAV history yet" with the oracle address and a link to publish.

---

## 7. Motion

| Interaction | Duration | Easing | Notes |
| --- | --- | --- | --- |
| Page fade-in | 240 ms | `cubic-bezier(0.22, 1, 0.36, 1)` | 8 px translateY only on first paint |
| Dialog open | 200 ms | same | opacity + scale 0.98→1 |
| Sheet open | 260 ms | same | translateY 100%→0 |
| Row hover | 120 ms | ease-out | background only |
| Toast | 180 ms | ease-out | translateY 8 px + fade |
| Value update | 300 ms | ease-out | number cross-fade, no counting animation |
| Skeleton shimmer | 1.6 s | linear, loop | disabled on reduced motion |

`prefers-reduced-motion: reduce` disables all transforms and the shimmer; opacity changes remain at 0 ms.

---

## 8. Iconography

Lucide React, stroke 1.75, sizes 16 (inline), 18 (buttons), 20 (tiles), 24 (empty states). Domain mapping:

| Concept | Icon |
| --- | --- |
| Desk / book | `BookOpen` or `Rows3` |
| Offer | `HandCoins` |
| Open repo | `ArrowLeftRight` |
| Blotter | `Wallet` |
| Trade | `FileText` |
| Margin call | `TriangleAlert` |
| Top up | `PlusCircle` |
| Roll | `RotateCw` |
| Default | `Gavel` |
| Hold | `PauseCircle` / `ShieldAlert` |
| Issuer | `Building2` |
| Transparency | `LineChart` |
| Verify | `BadgeCheck` |
| Stellar | `Sparkles` (only in "built on Stellar") |

Never use crypto-specific logos without permission; a text chip "Stellar" is enough.

---

## 9. Tailwind 4 setup

```css
/* dashboard/app/globals.css */
@import "tailwindcss";

@theme {
  --color-canvas: #050b18;
  --color-surface: #0b1220;
  --color-surface-2: #111a2c;
  --color-surface-3: #16213a;
  --color-line: rgba(255, 255, 255, 0.08);
  --color-line-strong: rgba(255, 255, 255, 0.14);
  --color-ink: #e6edf7;   /* token is `ink`, not `text`: avoids clashing with Tailwind's text-* utilities */
  --color-muted: #94a3b8;
  --color-faint: #7a8aa0;
  --color-primary: #38bdf8;
  --color-primary-strong: #0ea5e9;
  --color-on-primary: #0f172a;
  --color-accent: #fbbf24;
  --color-success: #34d399;
  --color-danger: #fb7185;
  --color-info: #a78bfa;

  --font-sans: var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, SFMono-Regular, monospace;

  --radius-card: 1rem;
  --radius-control: 0.5rem;
  --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
}

@layer base {
  html { color-scheme: dark; }
  body {
    background: var(--color-canvas);
    color: var(--color-ink);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
  }
  ::selection { background: rgba(56, 189, 248, 0.28); }
  :focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
    border-radius: 2px;
  }
  .tnum { font-variant-numeric: tabular-nums; }
}
```

Utility conventions:

- Compose with `cn()` (clsx + tailwind-merge) exactly like the reference dashboard.
- Component variants via `class-variance-authority` for buttons/badges.
- No inline hex values in components; always use theme tokens (`bg-surface`, `text-muted`, `border-line`).
- Gradients live in `globals.css` classes (`hero-gradient`, `cta-gradient`), not repeated inline.

---

## 10. Accessibility checklist

- [ ] Every interactive element reachable by keyboard, with a visible focus ring.
- [ ] Contrast: body ≥ 4.5:1, large ≥ 3:1 — the tokens above satisfy this on `canvas` and `surface`.
- [ ] Status colours paired with text.
- [ ] Form errors linked with `aria-describedby` and announced.
- [ ] Dialog focus trap + Escape + return focus (Radix defaults).
- [ ] Charts have data tables.
- [ ] Touch targets ≥ 44×44 px.
- [ ] `lang="en"` on `<html>`, page titles unique (`Apstar · Desk`).
- [ ] Reduced motion respected.
- [ ] Zoom to 200% does not break layout (tables scroll horizontally inside their container).

---

## 11. Do / don't

| Do | Don't |
| --- | --- |
| Lead with the number: `98.92% · required 101.00%` | "Your collateral ratio is looking a little low" |
| Use one accent to draw the eye to the next action | Rainbow gradients on every card |
| Show the ledger and age next to data | Hide staleness in a tooltip |
| Explain `TBILL` as a demo instrument once, clearly | Sprinkle "real yield" language |
| Use mono for anything a user might copy | Use mono for paragraphs |
| Keep tables scannable with right-aligned numbers | Centre-align money |
| Animate state changes subtly | Count-up animations on every KPI |

---

## 12. Visual QA (screenshots for `evidence/screens/`)

Capture at 1440×900, dark, from the live deployment with live chain data. File names follow doc 11 §7:

1. `01-landing.png` — hero + live strip.
2. `02-desk.png` — offer table with one open offer and stats.
3. `03-open-dialog.png` — confirm dialog with collateral/interest summary.
4. `04-trade.png` — trade detail with ratio gauge and timeline.
5. `05-margin.png` — margin-call dialog + NAV shock annotation.
6. `06-default.png` — default close-out split dialog.
7. `07-issuer.png` — counterparty authorization table.
8. `08-verify.png` — green evidence table.
9. `09-mobile.png` — desk at 390×844.

Review each for: contrast, alignment, truncation, empty space, and whether the primary action is unmistakable. If a
screenshot needs a caption to be understood, fix the screen instead.
