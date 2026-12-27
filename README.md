# Page Sieve

Not enough filters when searching? Try Page Sieve.

Created this extension because I wanted to search novels in a more granular way (i.e., by ratings + readers, or by a calculated field)...

<table>
  <tr>
    <td><a href="docs/images/filters-on-page.png"><img src="docs/images/filters-on-page.png" alt="Guided filters for at least 10 chapters and a rating above 4 show four matching titles and dim the rest" width="520"></a></td>
    <td><a href="docs/images/panel-list.png"><img src="docs/images/panel-list.png" alt="The compact list with two editable filter chips, four titles and their ratings" width="260"></a></td>
  </tr>
</table>

## What it does

Page Sieve turns any paginated catalog (web novels, manga, books, games, products) into one list you can
sort and filter. You choose which details to track by pointing at them on the page. There's no code or
selectors to write, and it takes under a minute per site.

- **Sort and filter across every page you've visited,** not just the 20 titles in front of you.
- **Filter on any detail,** like `completed`, `>100` chapters, rated `>4.5`, updated `<30d`.
- **Make up your own columns,** like views per chapter or days since the last update.
- **Apply your filters to the site itself,** dimming or hiding the cards that don't match.
- **Pull in details the site doesn't show,** read from the data the page already loaded.
- **Everything stays in your browser.** No server, no account, no analytics.

## The problem

Catalog and search pages show maybe 20 titles at a time, spread over dozens of pages, and their own
sorting and filtering is usually limited. You can often sort by "latest" or "popular", but not by
rating *and* chapter count. You can't hide titles you've already ruled out, and you can't filter on
whatever detail matters to you, like "completed, over 100 chapters, rated above 4.5, updated this month".

So people end up paging through the catalog with the details in their head or in a scratch
spreadsheet: open page 1, note the promising titles, open page 2, try to remember how they compared
to page 1. Every site lays its cards out differently, and general-purpose scraping tools are built
for exporting data, not for browsing.

## Install (Chrome / Edge / Brave)

1. Open `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose this project folder (the one containing `manifest.json`).
4. Pin the icon if you like. Shortcut: **Alt+Shift+T** (change it at `chrome://extensions/shortcuts`).

Tabs that were already open before installing still work: clicking the icon injects the scripts.

## Quick start

1. On a catalog / search / browse page, click the icon → **New tracker**. (New to it? Right-click the icon →
   **Guide & playground** to try everything on a sample catalog first.)
2. **Pick the card.** Hover anything in the list. The highlight snaps to the whole card it belongs to
   and outlines the similar cards. Use `↑`/`↓` to make the box bigger or smaller, then click.
   Without a mouse, press `Tab` to reach a card, `←`/`→` to go through its parts and `Enter` to pick.
3. **Pick fields.** Click the parts of any outlined card you want as columns: title first (its link
   identifies the item), then rating, chapters, views, status, cover image… Rename columns if the
   guessed name is wrong, and drag a field by its handle (or focus the handle and press `↑`/`↓`) to
   change the column order. Click **Done picking**.
4. **Save.** "Collect on pages matching" decides where it collects: `*` = one path part,
   `/**` at the end = that page and everything below, `/**` alone = the whole site.
5. **Browse.** Items from each page are added (no duplicates, keyed by link). Infinite-scroll pages
   are followed as they load. Rows from the current page have an accent bar on the left.

<a href="docs/images/pick-card.png"><img src="docs/images/pick-card.png" alt="Picking a novel card on the page and choosing the fields to track" width="560"></a>

Use the sort menu above the compact list and the arrow to change direction. **Table** shows resizable
columns with clickable sort headers. Click the tracker name to switch trackers (each shows its item count
and whether it collects on this page), click a row to open it, `×` to remove (it won't come back). The
**Collecting** dot under the name pauses and resumes collecting. `⋯` has the guide, New / Edit
tracker, Export CSV/JSON (exports what the filters show), Clear list and Delete tracker.

**Floating or docked.** The View button in the header switches between:

- **Floating**: a window over the page. Drag it by its header, resize it from the corner.
- **Docked right**: full window height on the right, resized by dragging its left edge (or `←`/`→`
  on the edge). The page is pushed over so nothing is covered; turn off **Push page aside** in the same
  menu on a site whose layout doesn't like that.
- **Minimise to badge**: a small counter you can drag anywhere; click it to expand.

The same menu has the **colors**: Plum (the default), Mono (black and white), Paper, Forest or Frost,
on Auto, Light or Dark. Auto follows your system. The choice applies on every site and in the guide.

<a href="docs/images/panel-docked.png"><img src="docs/images/panel-docked.png" alt="The panel docked on the right at full height, with the catalog page pushed to the left" width="560"></a>

**⋯ → Guide & playground** opens five hands-on exercises in a separate tab. Guided mode highlights each control
in the panel or sample catalog and checks your work as you go. Switch to **Explore** to try the exercises
in any order. Open **Reference** for a topic list and interactive examples beside the instructions. Practice data stays separate from your trackers.

Values are read by meaning, not as plain text: `★ 4.6`, `Ch. 213`, `1.2M views` and
`Updated 3 days ago` all sort as numbers or dates.

The picker suggests names such as **Price**, **Salary**, **Rent** and **Beds** when the label or card
provides enough context. You can edit the names before saving.

Prices keep their currency and local formatting. For example, €1.249,95 sorts as 1249.95.
For a pay range like $128k–$155k, sorting and numeric filters use the lower amount (128000).
Enter thresholds as numbers such as 120000 or 120k. Compare listings in the same currency
and pay period. Page Sieve does not convert currencies or annualize pay.

Selected tags wrap in the filter editor. With three or more selections, open the count to see the choices.

## Turn pages

**Turn pages** in the panel pages through a search for you, in your tab, where you can watch it.

- **How many.** Set a number from 1 to 50 (this page counts as the first) and click **Start**. It
  remembers the last number. On sites without pages, one page is one scroll to the bottom or one
  **Load more** click.
- **Pace.** On each page it waits until the cards are collected, then 4–8 seconds more before moving
  on, so sites don't block you for paging too fast.
- **Progress.** The line under the tracker name shows `▶ Turning pages · 4 of 10 · +87 new` with a
  **Stop** button; minimised, the badge shows `4/10`. At the end it says `Done · 10 pages · +214 new`,
  or why it stopped early.
- **Continue.** It remembers where each search stopped. Back on that search, the button offers
  **Continue from page 11** or **Start here instead**. Continue first rereads from page 1 while pages
  still bring new items (at most 5 pages, not counted), to catch works updated since last time.
- **No Next link found?** When it stops with "no Next link" on a site that does have one, click
  **Point at the Next link** (in that line, or in the Turn pages menu), then click the site's Next link
  or button once. The tracker remembers it for that site.
- **When it stops.** At the number you set, or earlier when there's no next page, a page has no cards
  or asks it to slow down, you go to another page or switch tracker, you close the panel, or you press
  Stop.

## Filters

Open **Filters → Add filter** and choose a field, comparison and value. Short lists of text values
have checkboxes. **Match all** requires every rule. **Match any** accepts any one. Search narrows
both modes. Collapse Filters to see editable chips. Use × on a chip to remove its rule.
Filters are saved per tracker. **Expressions** lets you type the following directly.

| Column type | Examples |
|---|---|
| Number (cells containing a number) | `>4.5` `<=100` `10..50` `100..` `..50` `213` `!=0` `>=1.2M` |
| Date (`3 days ago`, `Oct 12, 2025`) | `<7d` (newer than 7 days) `>3m` (older than 3 months) `1d..2w` `>2025-01-01` |
| Text | `dragon` (contains) `!hiatus` (doesn't) `"dragon chef"` (phrase) `="Ongoing"` (exactly) |
| Any | `/regex/i` `!/regex/` `empty` `!empty` |

Space = AND, ` | ` = OR (`Ongoing | Hiatus`). An incomplete regex turns the box red and hides nothing.

**Tags.** Pick a tag inside a group or choose Tags in field settings. Page Sieve recognizes common
group labels, tag links and recurring chips. Use Text to opt out. The compact list previews two tags
with matches first. Expand a row to see the rest. Search checks every captured tag. In Filters,
choose Has any, Has all or Excludes and search the checklist. To recover tags cut off in earlier
versions, revisit the source pages while collecting.

<a href="docs/images/tags-docked.png"><img src="docs/images/tags-docked.png" alt="The docked tag filter with Found Family selected and matching tags shown first" width="560"></a>

**Filter the page itself:** **On page** (Show all / Dim / Hide) applies the same filters to the site's
own cards: Dim fades the ones that don't match, Hide removes them from view. Items removed with ×
count as not matching. Works on infinite-scroll pages and while collecting is paused. Clear the
filters, pick Show all, or close the panel to restore the page.

## Calculated fields

Choose **Calculated field** next to the sort menu or beside **Add filter**. Name the field, enter
a formula and check the sample values. Click a field name to insert it into the formula.
**Save & filter** keeps existing rules and adds a numeric rule for the new field.
Find saved formulas under **Calculated fields** in the filter field menu.
Hover over a calculated value or its filter field to see the formula. Click the calculator beside
the value, table heading or filter to keep the formula visible above the results. Press Escape to dismiss it.
To edit a formula, use **⋯ → Edit this tracker**.

| Formula | Gives |
|---|---|
| `{Views} / {Chapters}` | views per chapter |
| `{Follows} / {Views} * 100` | follows as a percentage of views |
| `today - {Updated}` | days since the last update (date columns count in days) |
| `{Updated} - {Started}` | days between two dates |

`+ - * /` and parentheses work. Column names go in `{ }` (case doesn't matter). A cell is blank when a
column it uses is blank or has no number, or when dividing by 0. Calculated fields sort and filter like
number columns, can use any picked column and the calculated fields above them, and follow renames made in
the editor.

<!-- IMAGE: a calculated field in the editor and in the list -->

## Page data

Many sites load more than they show: a table might list a title and a cost while the data behind it also
has start dates, funding source or coordinates, and the rest only appears when you click a row. Page
Sieve can read that data directly, with no clicking.

In ⋯ → Edit this tracker, click **Page data**. It lists the fields the site loaded for the cards on the
page, with values from the first card. Click a field to add it as a column. Each card is matched to its
record automatically, by an id that appears in the card (like a contract number or the id in its link);
the box says which one and how many cards matched. Page data columns have the usual Type and Extract
settings, and calculated fields can use them.

It works on sites that load their lists as data (`fetch` / `XMLHttpRequest` returning JSON), which most
modern sites do. It only reads responses the site already received; it never sends requests of its own.
If the box says no data was seen, reload the page or go to the next page so the site loads its list again.

## Field settings

In ⋯ → Edit this tracker, the settings button (sliders) next to a field sets:

- **Type**: Auto, Number (shows just the number: `Ch. 213` → `213`), Text, or Date.
- **Extract**: a regex that keeps only part of the text: the first `( group )`, or the whole match.
  `Ch\.\s*(\d+)` keeps `45` from `Vol. 3 Ch. 45`. No match = blank cell.

Sample values update live as you type. Settings also apply to items already collected (the original
text is stored; numbers and dates are worked out when the list is shown).

## Limits

- Text drawn inside images or a `<canvas>` can't be read, and neither can content inside iframes.
- If a site completely changes its layout, the tracker finds 0 cards. The status line says so;
  use ⋯ → Edit → Re-pick card.
- It only sees pages you open, or pages it turns for you when you ask it to. It never fetches pages in the background.
- Page data only covers what the site loads as JSON. Details fetched only when you open an item
  aren't there until you open it.

## Privacy

Everything stays in your browser's extension storage on this computer. Page data is read from
responses the site already sent to your browser, inside the page; nothing is copied anywhere else.
The extension has no server, no accounts and no analytics, and it doesn't sync. The only network
traffic is cover thumbnails in the list, which load from the site you picked them on, just as they do
on the page. Use Export CSV/JSON to keep a copy.

## Development

### Files

- `content/picker.js`: hover/click picker overlay
- `content/selectors.js`: builds selectors that survive page changes (skips hashed class names)
- `content/values.js`: turns text into sortable numbers/dates; per-field type + extract regex
- `content/formula.js`: calculated field formulas (`{Views} / {Chapters}`)
- `content/extract.js`: reads a card's fields; guesses column names
- `content/netwatch.js`: runs in the page's own context and passes the JSON the site loads to the extension
- `content/pagedata.js`: keeps those records and matches each card to its record (page data fields)
- `content/filters.js`: the column filter syntax
- `content/pagefilter.js`: hides/dims the site's cards that don't match
- `content/store.js`: `chrome.storage.local` wrapper (keys start with `ps:`, or `ps-guide:` on the guide page)
- `content/theme.js`: the colour themes, light and dark. Plum uses the palette `4C1E4F` `B5A886` `FEE1C7` `FA7E61`
  `F44174`; Mono is black and white; Paper, Forest and Frost adapt [Flexoki](https://stephango.com/flexoki),
  [Everforest](https://github.com/sainnhe/everforest) and [Nord](https://www.nordtheme.com) (all MIT)
- `content/fonts.js`: loads the bundled fonts into the page under their own names
- `content/layout.js`: docked panel sizes
- `content/list.js`: compact rows and guided filter controls
- `content/panel.js`: the panel (shadow DOM), floating or docked
- `content/main.js`: collects on page load / DOM changes / client-side navigation
- `background.js`: toolbar icon, shortcut, and opening the guide
- `guide.html`, `guide/`: the guide & playground page (`content.js` is the text, `catalog.js` the sample catalog)
- `fonts/`: Literata (headings) and Instrument Sans (everything else), latin subsets, SIL Open Font License
- `icons/`: `icon.svg` (48/128 px) and `icon-small.svg` (16 px) are the logo sources;
  `python icons/render.py` regenerates the PNGs
- `scripts/release.py`: bumps the version, dates the changelog and tags a release

### Testing

Run `python test/serve.py` (serves this folder on port 8766 with caching off) and open:

- `http://localhost:8766/test/unit.html`: unit tests for parsing, selectors, filters, calculated field formulas,
  colour contrast, dock sizes and storage keys
- `http://localhost:8766/test/sites.html`: picks cards and fields on pages shaped like AO3, NovelUpdates,
  Royal Road and Scribble Hub (`test/fixtures/sites/`, made-up content) the way the editor does, and checks every
  value and some filters. Covers AO3's square of icons (rating, warnings, category, complete), star ratings that
  only exist in a `title`, stats told apart only by position, and cards missing a stat. Each fixture page also
  opens on its own with the real panel. `node test/fixtures/sites/generate.js` rebuilds the four fiction fixtures.
  Four standalone synthetic fixtures (steam.html, shop.html, jobs.html and homes.html) exercise game listings,
  product prices, salaries and monthly rents. They cover tag search, numeric cutoffs and combined filters offline.
- `http://localhost:8766/guide.html`: the guide page, running on the same `chrome.*` shim
- `http://localhost:8766/test/fixtures/catalog.html`: fake paged catalog that loads the real content
  scripts through a `chrome.*` shim (`test/harness.js`). Use the "Toggle panel" button in the top bar.
- `http://localhost:8766/test/fixtures/infinite.html`: infinite-scroll version
- `http://localhost:8766/test/fixtures/api.html`: a table drawn from JSON that has more fields than it
  shows, for page data ("Load page 2" fetches more without reloading)
