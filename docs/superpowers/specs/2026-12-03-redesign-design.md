# Page Sieve redesign: calmer panel, docked view, guide with playground

Status: **agreed 2026-12-03**. Mockup: `docs/design/redesign-mockup.html` (font A, light + dark).

## Why

The panel works, but it reads as cluttered. In the list view there are six stacked bands before the first
row (header with 5 buttons, a 4-part status line, search + Page switch + Collecting toggle, column names,
a filter box under every column, then a footer). Every element has the same visual weight, three accent
colours (green, blue, amber) compete in the status line, and the always-visible filter row fills the table
head with grey placeholder text. The blue-on-grey scheme is the generic "dev tool" look.

Goal: **minimal at rest, everything still one click away.** Nothing the user can do today goes away.

## Critique of the current panel (design-critique pass)

| Finding | Severity | Fix in the redesign |
|---|---|---|
| Six horizontal bands before the data; the list starts ~170px down a 500px panel | 🔴 | Three bands: header, one toolbar, table. Status merges into the header line and footer. |
| Filter box under every column, always shown, with placeholder syntax | 🔴 | Column filters hidden behind a **Filter** button; active filters shown as removable chips. Filter row opens on demand. |
| Status line mixes 4 facts in 3 colours ("25 cards", "+25 new", "74 saved", "Dimming 7 of 25") | 🟡 | One quiet line: a Collecting dot (click to pause) + "25 here · 25 new". Totals move to the footer. |
| Header has 5 icon buttons (switcher, ⋯, ?, –, ×) | 🟡 | Switcher, then **View** (float / dock / minimise), ⋯ (now holds Guide too), ×. |
| Page Off/Dim/Hide segmented control is always taking a full slot, even with no filters | 🟡 | One compact "On page: Dim ▾" button; muted until filters exist. |
| Muted text (#9a9ca1 "faint") used for real content and placeholders is ~2.7:1 | 🟡 | All text ≥ 4.5:1; placeholders use the muted token (≥ 4.8:1). |
| Row remove (×) is invisible until hover, so keyboard/touch users don't know it exists | 🟢 | Visible on row focus too; 28px target. |
| Icon buttons are 28px; some links 12px text | 🟢 | 32px icon buttons, 13px minimum text. |

What works and stays: the shadow-DOM isolation, keyboard-driven picker, tabular numerals, sortable headers,
the "on this page" marker, the editor's step structure.

## Colour palette (rolled on coolors.co)

Rolled palette: `#4C1E4F` plum · `#B5A886` sand · `#FEE1C7` cream · `#FA7E61` coral · `#F44174` rose.
Tokens are derived from it and checked for WCAG AA (ratios against the main background):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FFF8F1` (cream, lifted) | `#1D0F20` (plum, deepened) | panel background |
| `--soft` | `#FBEBDC` | `#2A1730` | inputs, chips, hover |
| `--fg` | `#4C1E4F` plum — 12.4:1 | `#FEE1C7` cream — 14.7:1 | text |
| `--mut` | `#7A5F6E` — 5.4:1 | `#B5A886` sand — 7.8:1 | secondary text, placeholders |
| `--acc` | `#B8432A` deep coral — 5.2:1 | `#FA7E61` coral — 7.2:1 | links, focus ring, sort arrow, active state |
| `--fill` | `#FA7E61` coral | `#FA7E61` coral | primary button / badges, with `#2A1030` text (6.8:1) |
| `--rose` | `#C21F55` — 5.5:1 | `#F7688F` — 6.4:1 | danger, invalid filter |
| `--sand` | `#B5A886` | `#B5A886` | decoration only: scrollbars, dividers, picker outline on the page |

Coral and sand never carry text on light backgrounds (2.4:1 / 2.2:1); they're fills and lines only.

## The three deliverables

### 1. Calmer panel (both layouts)
- Header: tracker switcher · Collecting dot + "25 here · +25 new" underneath the name · View · ⋯ · ×.
- Toolbar: search box (placeholder "Search 74 items") · **Filter** (count badge) · **On page** (Show / Dim / Hide).
- Active filter chips row (only when filters exist): `Rating > 3.1 ×` `Readers > 57 ×` · Clear.
- Filter button opens the per-column filter row (today's behaviour), with the syntax hint shown once as a
  single line above it instead of a placeholder in every box.
- Table: 44px rows, 28×40 covers, no zebra, hairline dividers, numbers right-aligned in tabular figures.
- Footer: "47 of 74 · sorted by Readers, high to low".
- ⋯ menu: Guide & playground, New tracker, Edit, Export CSV / JSON, Clear list, Delete.
- Editor (wizard) gets the same tokens and spacing; its structure doesn't change.

### 2. Docked panel view ("panel instead of popup")
- A **View** button in the header switches Float ⇄ Dock right (and Minimise, which replaces the – button).
- Dock right: full window height, 400px default, resizable from its left edge (320–720px), no radius,
  hairline left border. The page is pushed left (`margin-right` on `<html>` while docked) so nothing is
  covered; can be turned off per site if a site's layout breaks.
- Choice saved globally (last used), size saved separately for float and dock.
- Picker, page filter and editor work the same in both layouts.

### 3. Guide & playground page
- A real extension page (`help.html`, opened in a new tab from ⋯ → Guide, the empty state, and the toolbar
  icon's right-click menu), replacing the in-panel help view.
- Layout: section list on the left (with ✓ as you complete each "Try it"), reading column in the middle,
  a **playground** on the right: a small fake catalog (12 novel cards) with the real panel docked beside it.
- Every example is live: clicking `>4.5` puts it in the playground's Rating filter; "Try it" buttons start the
  picker on the playground cards, switch Page to Dim, add a derived column, etc.
- The playground uses its own storage key prefix, so nothing touches the user's real trackers. "Reset
  playground" puts it back to the starting state.

## Approaches considered for the docked view

1. **In-page dock (recommended).** Same shadow-DOM panel, positioned `fixed; right:0; top:0; bottom:0`.
   One code path for both layouts; the picker and page filter keep working as they do now; works in every
   Chromium browser. Cost: we have to push the page aside ourselves, which a few sites with fixed layouts
   may fight.
2. **Chrome's native side panel (`chrome.sidePanel`).** Looks native and never overlaps the page. Cost: the
   panel moves into an extension page and has to talk to the content script for every item, filter and
   pick — a rewrite of the panel's data flow; one side panel per window, not per tab; no floating mode
   from the same code.
3. Float only, with a "snap to edge" — cheapest, but it's still a popup over the page, which is what the
   request is moving away from.

**Decided (2026-12-03): approach 1, in-page dock.**

## Typography
The system UI stack (Segoe UI) reads as default next to the new palette, so the panel gets its own font.
- Bundled with the extension as latin-subset variable `.woff2` files (OFL-licensed), no network requests.
- Registered with the `FontFace` API under a namespaced family (`"PS Sans"`, `"PS Display"`), because
  `@font-face` inside a shadow root is ignored by Chrome. Namespacing keeps the site's own fonts untouched.
- Files listed in `web_accessible_resources` so the content script can load them on any site.
- Must have tabular figures (`tnum`) for the number columns. Checked: Instrument Sans, Bricolage Grotesque
  and Onest have them; Fraunces doesn't, so it can only be used for headings (option A does exactly that).
- **Decided: option A.** Fraunces (variable, opsz + wght) for tracker names, headings and the guide's titles;
  Instrument Sans (variable, wght) for everything else, including the table. Both OFL, from the Google Fonts
  repositories; latin subset only (~100 KB total). The OFL licence text goes in `fonts/`.
- Fallbacks: `"PS Display", Georgia, serif` and `"PS Sans", system-ui, sans-serif`, so a font that fails to
  load falls back to a plain look instead of breaking.

## Non-goals
- No change to collection, filters syntax, storage format, or the picker's logic.
- No fonts loaded from the network (only bundled files).

## Decisions
1. Docked view: in-page dock.
2. Font: A, Fraunces + Instrument Sans.
3. Help: moves fully out of the panel to the guide page; the panel keeps only the one-line syntax hint above
   the filter row (my call, from the mockup; easy to revisit).

## Left to the builder
- Exact docked default width (400px in the mockup) and how the push-aside behaves on sites that fight it.
- Which guide sections get a "Try it" step beyond the ones in the mockup.
- Polish of the editor (wizard) in the new tokens, keeping its structure.
