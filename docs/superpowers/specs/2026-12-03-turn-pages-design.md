# Turn pages for me — design

Approved 2026-12-03. Builds on the redesign (now in `main`).

## Why
Collecting a big search today means paging by hand: open page 1, wait, click Next, wait, and so on. The owner wants to start it and sit back while it turns the pages, and end up with a set number of pages covered and their items in the list. Next time, it should carry on where it stopped.

## What it does
- **Turn N pages.** From the page you're on, it collects, waits, goes to the next page, and repeats until it has covered N pages (this page counts as the first). N is a number you set next to the button; it remembers the last value. At most 50 per run.
- **Scroll-only sites.** Where there are no pages, one "page" is one scroll to the bottom that loads more cards (or one click on a "Load more" button). "10" means ten loads.
- **Continue.** For each tracker and each search, it remembers the last page reached. Coming back to the same search later, the button offers **Continue from page 11** (jumps there and runs N more) and **Start here instead**.
	- **Catch-up first.** Before jumping, Continue reads from page 1 forward while pages still bring new items, and stops at the first page with nothing new (normally just page 1). Catch-up pages don't count toward N, and catch-up stops after 5 pages. This picks up works that were updated and moved to the top since last time (AO3 "sorted by date updated").
- **Pace.** On each page it waits until the cards have been collected, then 4–8 seconds more (random within that range) before moving on. Sites like AO3 block fast paging.
- **Stops early when**: there's no next page (no Next link / a scroll brings nothing new for 10 s), a page shows no cards, the page looks like an error or a "retry later" / "too many requests" page, you navigate somewhere else, you close the panel, or you press Stop. It says why it stopped.
- **While running**, the panel's status line shows it, with Stop; minimising keeps it running and the badge shows the progress:

```
Fluff, sorted by update ▾
▶ Turning pages · 4 of 10 · +87 new            [ Stop ]
```

- **When done**, it stays on the last page and the status line says: `Done · 10 pages · +214 new` (or `Stopped at page 6: no Next link`). It clears on the next action.

## Approaches considered
1. **The page turns itself, in your tab (chosen).** The content script clicks Next / follows the next address, or scrolls, and carries the run across page loads with a note it keeps for that tab. Collection is exactly what happens when paging by hand (cards, page data, On page dimming); you can see it and stop it. Cost: the tab has to stay open; a site that fights automated clicks could stop it.
2. **The background drives the tab.** The service worker loads each address and tells the page when to collect. Survives reloads better, but needs the `tabs` permission, and Chrome sleeps the service worker after ~30 s idle, which fights the multi-second waits. More messaging for no gain the user sees.
3. **Fetch pages without showing them.** Fast and invisible, but breaks "only sees pages you open", misses sites that build their lists with scripts, never sees page data, and is the most likely to be blocked.

## How (decided)
- **Where the run lives.** In the content script (`content/autopage.js`, new). A run's state (`{ tracker, searchKey, total, done, catchUp, added, startedAt }`) is kept for the tab in `chrome.storage.session`, keyed by the tab's id, so it survives page loads, dies with the browser session, and the site can't read it. The content script learns its tab id from the background (`{ type: 'ps:tab' }` → `sender.tab.id`); the background allows content scripts to use session storage (`chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' })`).
- **On every page load** `main.js` checks for a run for this tab. If there is one and the page belongs to the same tracker and search, it waits for collection, the pause, and moves on; otherwise it ends the run.
- **Finding the next page**, in this order:
	1. a Next link the person picked for this tracker (saved as `recipe.next`, a page-level selector);
	2. `<link rel="next">` or `a[rel=next]`;
	3. a visible link or button whose text or label is "Next", "Next page", "›", "»", ">" or whose class contains `next` (not disabled);
	4. none found and the page grows when scrolled → scroll mode; a "Load more" / "Show more" button → click it.

	If none of these works, the panel says so and offers **Point at the Next link** (the picker, in a new `next` mode that picks any element on the page).
- **Following a link**: navigate to its address (`location.assign`), not a synthetic click, when it has one; click only buttons and links without an address (sites that page with scripts). Client-side navigation is noticed by the existing URL watcher in `main.js`.
- **The search key**: the page address with the page number removed: query keys `page`, `pg`, `p`, `offset`, `start`, and path parts like `/page/3`, `/pg/3`. The page number read from those (1 if none). For sites with no page number in the address, the last address reached is remembered instead.
- **Memory**: `ps:runs` in `chrome.storage.local` → `{ [trackerId]: { [searchKey]: { lastUrl, lastPage, at } } }`, written after each page. Clear list / Delete tracker clear that tracker's entry.
- **Collecting paused** → starting a run turns collecting on (turning pages without collecting does nothing).
- **Promise in the README** changes from "It only sees pages you actually open" to "It only sees pages you open, or pages it turns for you when you ask it to. It never fetches pages in the background."

## Calls made in the builder read-through (check these)
- **The button only works where the current tracker collects.** On a page the tracker doesn't cover, it's disabled with the reason in its tooltip. Switching tracker or navigating to another search ends a run.
- **Catch-up needs a page number in the address.** It goes to the search with page 1. On sites without one (and on scroll-only sites), Continue skips catch-up.
- **Continue on scroll-only sites** scrolls past the remembered number of loads first, without the 4–8 s pauses (only waiting for each load), then runs N real ones.
- **"New items" for catch-up** = items added to the list on that page (the same count as "+N new").
- **Closing the panel stops the run**: everything stays visible and stoppable. Minimising doesn't.

## Non-goals and anti-goals
- No background or hidden tabs, no fetching pages, no schedules, no several tabs at once.
- No "until the end" without a number; never more than 50 pages in one run.
- Anti-goal: anything that makes a site rate-limit or block the person. When in doubt, slower.

## Tests
- Unit: `searchKey(url)` and `pageOf(url)` on AO3, NovelUpdates, Royal Road, Scribble Hub and fixture addresses; `findNext(document)` on the site fixtures (each gets a pager); `looksBlocked(text)` on a "Retry later" page; the catch-up rule as a pure function (`(pages with new items) → stop page`).
- Scripted, in the test pages: `test/fixtures/catalog.html` (pager with full page loads) for N pages, Continue and Stop; `test/fixtures/infinite.html` for scroll mode; an empty page and a "Retry later" page for the early stops.

## Left to the builder
- Exact wording of the status messages, and the number box's look (in the redesign's style).
- How long to wait for cards on a slow page before calling it "no cards" (start at 10 s).
- Which element to scroll when a site scrolls inside a box instead of the window (the nearest scrollable ancestor of the cards).
- A short section in the guide, and a changelog line under Added.
