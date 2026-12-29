# Changelog

## [Unreleased]

## [0.8.0] - 2026-12-29

### Added
- On a site without a tracker, the panel lists your trackers on other sites. Click one to open the last page it added
  items from.
- When a tracker doesn't cover the page you're on, Open its page takes you to one it does.

### Changed
- Websites can no longer read what's inside the Page Sieve panel.

### Fixed
- Exported CSV files are safe to open in Excel or Google Sheets: text from a page that starts like a formula stays text,
  with a ' in front.

## [0.7.0] - 2026-12-29

### Added
- A short notice of what Page Sieve reads, saves and sends, the first time you open it. Nothing is read or collected until
  you click Agree. If you already have trackers, they stay as they are and carry on once you agree.

## [0.6.0] - 2026-12-28

### Added
- Choose fields from ten site presets, with examples from the page and a manual setup option.
- Name a preset tracker, preview its fields on the page and open the full editor with those selections.
- Guide & playground now starts with a preset and a Turn pages exercise using three simulated catalog pages.
- AO3’s manual picker highlights the four squares and offers an Add AO3 squares button.
- Edit a tracker made from a preset with the same checkboxes: ⋯ → Edit this tracker.
- New tracker warns you when another tracker already collects the same items, with a link to edit that one.

### Changed
- Remove buttons stay at the top right of list and table rows.
- New icon: a sunset filter.
- Page Sieve now asks for Chrome 123 or newer (or a matching Edge or Brave). Older versions showed some colors wrong.

## [0.5.1] - 2026-12-28

### Changed
- Add filter, Calculated field and Match all stay in view at the bottom of Filters, however many filters are above them.

### Fixed
- AO3's squares now show in Table view too, with short words next to them and the full words on hover.
- The floating panel no longer gets a second scrollbar when Filters is open.

## [0.5.0] - 2026-12-28

### Added
- AO3's four squares: click any one of them to add rating, pairing, warnings and status together. The list shows them
  as colored squares, with the words on hover or click.
- Filters for AO3's squares: click a value once to show only that, again to hide it, and a third time to clear.
- Sorting by an AO3 rating goes General, Teen, Mature, Explicit, with Not Rated last.

### Changed
- Dark Plum is easier on the eyes: a lighter background, softer text and coral, and tags that stand out more.
- Mono is softer in light and dark: off-white and dark gray instead of pure black and white.

### Fixed
- Picking a status icon that most items share, like AO3's "Complete", no longer leaves the other items blank. Pick it
  again in trackers where it did.
- On AO3, picking a title no longer gives a list of tags when an author has several works on the page.
- AO3's kudos get their own column name.
- Selected text in the panel is easy to see in every theme, including while you type in a box.

## [0.4.1] - 2026-12-28

### Fixed
- Turn pages now turns as many pages as you ask for. It used to count the page you started on, so 10 turned only 9.

## [0.4.0] - 2026-12-28

### Added
- The guide has a Reference: a topic list with small examples you can change to see what happens.
- Color themes: choose Plum, Mono (black and white), Paper, Forest or Frost in the View menu, and keep it on Auto,
  Light or Dark. The choice applies on every site and in the guide.

### Changed
- The guide is now five hands-on exercises. Guided highlights the next thing to click and checks your work as you go.
  Explore lets you do them in any order.
- Dividers, button and menu edges, progress markers and the "This page" bar are easier to see.
- Numbers in colored circles, like the filter count, are now light on a darker color.

### Fixed
- Dates in the guide's sample catalog no longer get older each time you come back.
- Pointing at a filter under the search box highlights the whole pill, not a box inside it.
- The Match all menu in Filters has its border back, and the tick in "Push page aside" is no longer faint.

## [0.3.0] - 2026-12-28

### Added
- Filters by field: pick a field, a comparison and a value, or tick values from a short list. Match all or Match any
  of them. Expressions still lets you type filters like `>4.5`.
- Tags: pick one tag and the whole group is collected. Search them, or filter by Has any, Has all or Excludes. Tag
  lists cut off in earlier versions fill in when you revisit the page while collecting.
- Calculated field, beside the sort menu and in Filters: write a formula and see it worked out on your items before
  saving. Hover over a calculated value, or click its calculator, to see the formula.
- Picking works without a mouse: Tab to a card and press Enter, then use the left and right arrows to go through
  its parts. Esc stops and takes you back to the panel.
- The picker suggests names such as Price, Salary, Rent and Beds when a card gives enough context.

### Changed
- The list now shows compact rows. The Table button brings back the resizable columns.
- Filter chips can be clicked to edit them.
- "Derived column" is now called "Calculated field".
- When nothing matches, the list says so and offers to undo the last filter or clear the search.
- In a narrow window the docked panel starts as the badge, so it no longer squeezes the page. Click it to open the
  results.
- Search and filter boxes have clearer borders in both themes.
- Prices keep their currency and local format (€1.249,95 sorts as 1249.95), and a pay range like $128k–$155k
  sorts and filters by its lower amount.

### Fixed
- Royal Road star ratings that exist only as a drawn star are read as a score instead of a piece of styling.
  Ratings already collected that way are corrected too.
- A space after a comparison no longer changes the result: `> 3.5` and `>3.5` now mean the same. `|` works without
  spaces around it.
- A search pattern that can't be read is explained right under the search box.
- Editing a tracker no longer forgets the Next link you pointed at.
- A filter that can't be read is skipped, explained beside its field, and no longer counted as active.

## [0.2.0] - 2026-12-20

### Added
- Turn pages: set a number of pages and Page Sieve turns them for you, a few seconds apart, and can
  continue where it stopped last time. If it can't find the Next link, point at it once and the tracker
  remembers it.
  While it runs, the status line says what it is doing (collecting a page, counting down to the next
  one, opening it) and how long the run has taken.
- Columns in the list can be resized: drag the edge of a column's name, or use the arrow keys on it.
  Double-click the edge to go back to the automatic width. Widths are kept for each tracker.
- The guide shows the installed version at the bottom.
- A docked view: the panel can sit full height on the right side of the window and push the page over,
  instead of floating on top of it. Switch with the View button; drag its left edge to resize.
- A guide & playground page (⋯ → Guide, or right-click the toolbar icon): read on one side, try every
  example on a sample catalog on the other. It keeps its own data, so your trackers are never touched.
- Star ratings and other icons with no text (the value only in their tooltip) can now be picked.
- Dates written month-day-year with dashes (10-18-2025) are read as dates.

### Changed
- New look: a plum and coral colour scheme in light and dark, with Literata and Instrument Sans fonts.
  All text meets the WCAG AA contrast level.
- A calmer list: the status sits under the tracker name with a Collecting dot you can click to pause,
  column filters show only when you click Filter, and active filters stay visible as removable chips.
- "Page: Off / Dim / Hide" is now one On page button, and minimising moved into the View button.
- A new toolbar icon: a page that fades from plum to coral, with a cream sieve over its corner.
- The on-page picking highlights use the new colours.

### Fixed
- Saving a new tracker on a site that already has one now shows the new tracker straight away, instead
  of the old one. Clicking Save twice no longer makes two trackers.
- AO3's rating, warning, category and completion icons are read on every work, not just on works
  that match the one you picked.
- A stat no longer shows up in the wrong column when a card is missing an earlier stat (a series
  with no rating yet).
- On AO3, picking a rating or other icon as the first field no longer collects just one work per
  search: the "Symbols key" link around every icon is no longer taken for the work's own link.
  This now also works on a search with only one result.
- Websites can no longer tell that Page Sieve is installed by asking for its font files.
- Reloading or updating the extension while the panel is docked no longer leaves the page pushed over.

### Removed
- The help view inside the panel, replaced by the guide page.

## [0.1.0] - 2026-10-18

### Added
- First version: pick a card and its fields on any catalog page, then collect items into one
  sortable, filterable list as you browse.
- Filters on numbers, dates and text, derived columns, and filters applied to the page itself.
- Details read from the data the page already loaded, and infinite-scroll pages followed as they load.
- CSV and JSON export.

[Unreleased]: https://github.com/josh-uudal/page-sieve/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/josh-uudal/page-sieve/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/josh-uudal/page-sieve/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/josh-uudal/page-sieve/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/josh-uudal/page-sieve/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/josh-uudal/page-sieve/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/josh-uudal/page-sieve/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/josh-uudal/page-sieve/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/josh-uudal/page-sieve/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/josh-uudal/page-sieve/releases/tag/v0.2.0
[0.1.0]: https://github.com/josh-uudal/page-sieve/releases/tag/v0.1.0
