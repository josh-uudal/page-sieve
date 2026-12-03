# Turn Pages For Me Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Turn pages" control that collects, waits 4–8 s, and moves to the next page (or loads more on scroll-only sites) for N pages, remembers where each search stopped, and can continue from there after a short catch-up.

**Architecture:** Pure address and pager helpers go in a new `content/paging.js` (unit-tested). The run itself is a new content script, `content/autopage.js`, that keeps its state per tab in `chrome.storage.session` so it survives page loads. `main.js` hands it each page after collecting. Where each search stopped is kept in `<prefix>runs` in `chrome.storage.local` via `content/store.js`. The panel gets a Turn pages popover, a status line while running, and a "Point at the Next link" picker mode.

**Tech Stack:** Vanilla JS classic scripts on `window.__PS`, MV3, `chrome.storage.local` / `chrome.storage.session`, browser-run tests (`test/unit.html`, `test/sites.html`, new `test/autopage.html`) served by launch config `test-site` (`python test/serve.py 8766`).

**Spec:** `docs/superpowers/specs/2026-12-03-turn-pages-design.md` (copied from the vault note's "Turn pages design" section).

## Global Constraints

- N is 1–50 (clamp), default 10, last value saved as `ui.turnPages`. Never more than 50 pages in one run.
- Pace: after the page's cards are collected, wait a random 4000–8000 ms before moving on. Wait up to 10 000 ms for cards on a page, and up to 10 000 ms for a scroll or Load more to bring new cards.
- Catch-up: at most 5 pages. They don't count toward N, but their new items do count in "+N new".
- Page parameters: query keys `page`, `pg`, `p`, `offset`, `start`; path parts `/page/<n>` and `/pg/<n>`.
- No new manifest permissions (`storage` already covers `chrome.storage.session`). No `tabs` permission, no `fetch` of pages, no background or hidden tabs.
- Follow a Next link with `location.assign(href)` when it has a real address. Use `.click()` only for buttons and links whose href is missing, `#…` or `javascript:`.
- Storage keys use the store prefix (`ps:`, or `ps-guide:` in the guide): session `<prefix>run:<tabId>`, local `<prefix>runs` = `{ [trackerId]: { [searchKey]: { lastUrl, lastPage, at } } }`, recipe field `next: { sel, text }`.
- Status copy: running `▶ Turning pages · 4 of 10 · +87 new` with a Stop button; ended `Done · 10 pages · +214 new` or `Stopped at page 6: no Next link`. The ended line clears on the next panel action.
- README promise, exactly: "It only sees pages you open, or pages it turns for you when you ask it to. It never fetches pages in the background."
- Panel look: polish, not redesign. Reuse the existing `.tb`, `.pop`, `.btn`, `.live` styles and the theme tokens. Text ≥ 12 px, contrast ≥ 4.5:1.
- Changelog line under `## [Unreleased]` → `### Added`, written for users. No notes-to-self or Claude traces in README, CHANGELOG or commits.
- Script order (manifest, `background.js` FILES, `guide.html`, `test/fixtures/catalog.html`, `test/fixtures/infinite.html`, `test/fixtures/sites/load-extension.js`): `paging.js` right after `pagefilter.js`, and `autopage.js` right after `panel.js` (before `main.js`).

## Review Focus

1. **A normal results page whose text says "Too many requests" or "Retry later"** (a work title, a summary) must not stop the run. "Blocked" is only judged on a page with no cards. Pinned by `pageVerdict` tests in Task 1.
2. **Pager links that look like Next but aren't** (`Last »`, `« Previous`, a disabled Next, a Next that points back to this page) must not be followed. Pinned in Task 1 (unit + Royal Road and AO3 last-page fixtures).
3. **Pressing Stop during the 4–8 s pause** must stop right away and never navigate afterwards. Pinned in Task 3 (scripted).
4. **Leaving mid-run** (Back, clicking a card, typing a URL) ends the run, and coming back to the search in the same tab does not restart it. Pinned in Task 3 (scripted).
5. **Starting on a page the tracker doesn't cover, or while collecting is paused.** The button is disabled with its reason in the first case, and collecting is turned on in the second. Pinned in Task 4 (scripted, in `test/autopage.html`).

---

### Task 1: Address and pager helpers (`content/paging.js`)

**Files:**
- Create: `content/paging.js`
- Modify: `test/fixtures/sites/generate.js` (a pager per site) and regenerate `test/fixtures/sites/*.html`; `test/unit.html` (load `paging.js`, tests); `test/sites.html` (load `paging.js`, a `findNext` test per site)

**Interfaces:**
- Produces `PS.paging`:
  - `searchKey(url: string): string`: origin (lowercased host) + path with `/page/<n>` and `/pg/<n>` removed and no trailing slash, + the query without the page keys, **sorted by key**, no hash.
  - `pageOf(url: string): number | null`: the number from `page`/`pg`/`p` or the `/page/<n>`, `/pg/<n>` path part. `null` when there is none, or only `offset`/`start` (their values aren't page numbers).
  - `withPage(url: string, n: number): string | null`: the same address with its page number set to `n` (same key or path form). `null` when `pageOf(url)` is `null`.
  - `findNext(root: Document | Element, saved?: { sel, text } | null, here?: string): { how: 'go', url } | { how: 'click', el } | { how: 'more', el } | null`. Order as in the spec: the saved pick (matches of `saved.sel`, the one whose cleaned text equals `saved.text`, or the only match), then `link[rel=next]` / `a[rel=next]`, then visible, enabled `a, button, [role=button], [role=link]` whose text or `aria-label`/`title`, with arrows `› » > →` and whitespace removed, is `next` or `next page` (case-insensitive), or whose text is only one of `› » >`, or whose class contains `next`. Then a "Load more" / "Show more" / "View more" / "See more" button gives `how: 'more'`. Elements inside `ps-panel` / `ps-overlay` are skipped. Disabled means the `disabled` attribute, `aria-disabled="true"`, or a `disabled` class on the element or its parent. A link to `here` (ignoring the hash) doesn't count.
  - `pageVerdict(cards: number, text: string): null | 'blocked' | 'nocards'`: `null` whenever `cards > 0`. Otherwise `'blocked'` if `text` matches `/retry later|too many requests|rate.?limit|slow down|try again later|temporarily unavailable/i`, else `'nocards'`.
  - `catchUpDone(added: number[], lastPage: number): boolean`: true when the last entry is 0 or `added.length >= Math.min(5, lastPage)`.
  - `pause(rnd = Math.random): number`: `4000 + Math.floor(rnd() * 4001)`.

- [ ] **Step 1: Write the failing unit tests** in `test/unit.html` under `// ---- paging ----`, with `const G = PS.paging`:

```js
test('paging: AO3 key drops page, sorts query', () => eq(G.searchKey('https://archiveofourown.org/tags/Fluff/works?page=3&work_search%5Bsort_column%5D=revised_at'),
  G.searchKey('https://archiveofourown.org/tags/Fluff/works?work_search%5Bsort_column%5D=revised_at')));
test('paging: AO3 page', () => eq(G.pageOf('https://archiveofourown.org/tags/Fluff/works?page=3'), 3));
test('paging: NovelUpdates pg', () => eq([G.pageOf('https://www.novelupdates.com/series-finder/?sf=1&sort=sdate&pg=4'), G.withPage('https://www.novelupdates.com/series-finder/?sf=1&pg=4', 1)],
  [4, 'https://www.novelupdates.com/series-finder/?sf=1&pg=1']));
test('paging: Royal Road page', () => eq(G.pageOf('https://www.royalroad.com/fictions/best-rated?page=2'), 2));
test('paging: path form', () => eq([G.pageOf('https://www.scribblehub.com/latest-series/page/3/'), G.searchKey('https://www.scribblehub.com/latest-series/page/3/'), G.withPage('https://www.scribblehub.com/latest-series/page/3/', 7)],
  [3, 'https://www.scribblehub.com/latest-series', 'https://www.scribblehub.com/latest-series/page/7/']));
test('paging: fixture pg', () => eq(G.pageOf(location.origin + '/test/fixtures/catalog.html?pg=2'), 2));
test('paging: no number', () => eq([G.pageOf(location.origin + '/test/fixtures/infinite.html'), G.withPage(location.origin + '/x', 2)], [null, null]));
test('paging: offset is dropped from the key but is not a page', () => eq([G.searchKey('https://s.test/q?offset=40&q=a'), G.pageOf('https://s.test/q?offset=40')], ['https://s.test/q?q=a', null]));
test('paging: blocked only without cards', () => eq([G.pageVerdict(12, 'Too Many Requests (a fic)'), G.pageVerdict(0, 'Retry later'), G.pageVerdict(0, 'Nothing here')], [null, 'blocked', 'nocards']));
test('paging: catch-up', () => eq([G.catchUpDone([12, 0], 10), G.catchUpDone([12], 10), G.catchUpDone([3, 3, 3, 3, 3], 10), G.catchUpDone([4], 1)], [true, false, true, true]));
test('paging: pause range', () => eq([G.pause(() => 0), G.pause(() => 0.99999)], [4000, 8000]));
```

Plus `findNext` on DOM snippets added to `#side` and removed after: `<a rel="next" href="?pg=2">` → `{ how:'go', url: …?pg=2 }`; `<a href="?page=9">Last »</a><a href="?page=1">« Previous</a>` → `null`; `<li class="next"><span class="disabled">Next →</span></li>` → `null`; `<a href="#" class="next">Next</a>` → `how:'click'`; `<button>Load more</button>` → `how:'more'`; a Next link whose href is `location.href` → `null`; saved `{ sel:'nav a.pg', text:'Onward' }` with two `a.pg` → the one with that text.

- [ ] **Step 2: Run.** Open `http://localhost:8766/test/unit.html` and read `window.TEST_RESULT`. Expected: the paging tests fail (`PS.paging` undefined).

- [ ] **Step 3: Implement `content/paging.js`** with the interface above. Use `URL` / `URLSearchParams`, and `PS.values.clean` for link text. Add the script to every list in Global Constraints.

- [ ] **Step 4: Run.** `unit.html` → `fails === 0`.

- [ ] **Step 5: Give each site fixture a pager** in `generate.js`, after the list in `#site`, then run `node test/fixtures/sites/generate.js`:
  - AO3: `<ol class="pagination actions" role="navigation">` with `<li class="previous"><span class="disabled">← Previous</span></li>`, page numbers, `<li class="next" title="next"><a rel="next" href="/works?page=2">Next →</a></li>`
  - NovelUpdates: `<div class="digg_pagination">` … `<a class="next_page" href="./?sf=1&pg=2">›</a>` (no `rel`)
  - Royal Road: `<ul class="pagination">` … `<li><a href="?page=2">Next ›</a></li><li><a href="?page=10">Last »</a></li>`
  - Scribble Hub: `<ul class="simple-pagination">` … `<li><a href="#page-2" class="page-link next">Next</a></li>`

- [ ] **Step 6: Add `findNext` site tests** in `test/sites.html` (in each site's group, root = the sandbox). Expected: AO3 `go` …`?page=2`, NovelUpdates `go` …`pg=2`, Royal Road `go` …`page=2` (not Last), Scribble Hub `click`. Plus an AO3 last-page variant: swap the next `<li>` for `<span class="disabled">Next →</span>` and expect `null`. Run `sites.html` → `fails === 0`.

- [ ] **Step 7: Commit** `feat: address and pager helpers for turning pages`.

---

### Task 2: Where each search stopped (`content/store.js`)

**Files:**
- Modify: `content/store.js` (header comment, new key, methods), `test/unit.html`

**Interfaces:**
- Produces on `PS.store`: `RUNS` (`<prefix>runs`); `getRuns(): Promise<object>`; `saveRun(trackerId, searchKey, { lastUrl, lastPage }): Promise<void>` (adds `at: Date.now()`, serialized like the other writes); `clearItems(id)` and `deleteRecipe(id)` also delete `runs[id]`. `withPrefix(p)` also returns `RUNS`.
- Document `next: { sel, text }` (optional) in the `ps:recipes` comment.

- [ ] **Step 1: Failing tests.** `unit.html`'s `test()` is synchronous, so add `const pending = []; const atest = (name, fn) => pending.push(fn().then(r => results.push([name, r === true || r === undefined, …]), e => results.push([name, false, e.message])));` and move the `// ---- report ----` block into `Promise.all(pending).then(() => { … })`. Then:
  - `withPrefix('ps-guide:').RUNS === 'ps-guide:runs'`
  - `saveRun('tA','k',{lastUrl:'u',lastPage:3})`, then `getRuns()` → `tA.k.lastPage === 3` and `at` is a number
  - `clearItems('tA')`, then `getRuns().tA === undefined`. The same for `deleteRecipe`.
- [ ] **Step 2: Run** → these fail. **Step 3: Implement.** **Step 4: Run** → `fails === 0`.
- [ ] **Step 5: Commit** `feat: remember where each search stopped`.

---

### Task 3: The run (`content/autopage.js`) and its plumbing

**Files:**
- Create: `content/autopage.js`, `test/autopage.html` (scripted driver), `test/fixtures/paging.html`
- Modify: `content/main.js` (call `PS.autopage.onPage()` after the first `refresh()` and after each URL change), `background.js` (session access level, tab id), `test/harness.js` (`storage.session`, `runtime.sendMessage`), script lists (Global Constraints)

**Interfaces:**
- Consumes: `PS.paging.*` (Task 1), `PS.store.saveRun/getRuns` (Task 2), `PS.app.pageStats[id]` = `{ cards, added }`, `PS.app.matches(r)`, `PS.app.recipes`.
- Background: at top level, `chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' })`. In `onMessage`, `{ type: 'ps:tab' }` → `sendResponse(sender.tab ? sender.tab.id : null)`.
- Harness: `storage.session` with the same `get/set/remove` as `local`, backed by `sessionStorage` (per tab, survives reloads, as in Chrome). `runtime.sendMessage(msg)` resolves `1` for `ps:tab`, and for `ps:guide` does what `openGuide`'s fallback does (`window.open(getURL('guide.html'))`).
- Produces `PS.autopage`:
  - `start(trackerId, n, opts?: { from?: 'here' | 'continue', pace?: [min, max], wait?: ms }): Promise<void>`. Clamps `n`, saves `ui.turnPages`, and turns collecting on if it was paused (`saveRecipe({...r, collecting:true})`, then waits for `PS.app.refresh()`). `pace` and `wait` exist for tests only. They are kept in the run state, so they hold across page loads, and a website can't set them (it can't reach the isolated world or session storage).
  - `stop(reason = 'stop'): Promise<void>`. Cancels any pending pause or wait at once.
  - `status(): null | { running: true, done, total, added, catchUp: boolean } | { running: false, reason, pages, added, page }` (synchronous, from memory).
  - `dismiss(): void`: clears the ended note.
  - `memory(trackerId): Promise<null | { lastUrl, lastPage, at }>`: for `searchKey(location.href)`.
  - `onPage(): Promise<void>`.
  - Calls `PS.panel.runChanged()` (Task 4; guard with `?.` until then) whenever `status()` changes.
- Session state (`<prefix>run:<tabId>`): `{ tracker, searchKey, total, done, added, pageNo, catchUp: null | { lastPage, added: [] }, skip, mode: 'pages' | 'scroll', expect, pace, wait, startedAt, ended: null | { reason, pages, added, page } }`.
- Reason codes and their words after "Stopped at page N: ": `nonext` no Next link · `nocards` no cards on the page · `blocked` the site asked to slow down · `left` you left the search · `stop` you pressed Stop · `closed` the panel was closed · `tracker` you switched tracker · `end` no more items load. `done` shows `Done · N pages · +M new`.

**The loop, per page** (`onPage`, or straight after `start`):
1. No state, or `ended` set → nothing to do. The recipe is gone or doesn't match, or `searchKey(href) !== state.searchKey && href !== state.expect` → end `left`.
2. Wait (polling every 250 ms, up to `wait`) for `pageStats[tracker].cards > 0`. Then `pageVerdict(cards, document.title + ' ' + document.body.innerText.slice(0, 2000))` → end with that reason if it isn't `null`.
3. If `skip > 0` (a Continue arrival on a page already counted): `skip--` and go to step 5 without pausing or counting.
4. `await` the pause (`pace` range, default `PS.paging.pause()`, abortable). Then work out this page's new items: `pageStats[tracker].added` minus its value at the previous step in this same document (it adds up per address, so click and scroll steps would otherwise count earlier loads again). Add that to `added`. In catch-up, push it onto `catchUp.added`. Otherwise `done++`, `pageNo` = `pageOf(href) ?? pageNo + 1` (the start page is `pageOf(href) ?? 1`, or `lastPage` when continuing), and `saveRun(tracker, searchKey, { lastUrl: href, lastPage: pageNo })`.
5. Decide. In catch-up with `catchUpDone` true: clear `catchUp`, `expect = withPage(href, lastPage + 1)`, assign. `done >= total` → end `done`. Otherwise `findNext(document, recipe.next, href)`:
   - `go`: `expect = url`, save the state, `location.assign(url)`.
   - `click` / `more`: click it, then wait up to `wait` for the cards to change (`more`: the count grows; `click`: the first card's item key changes). If the URL changed meanwhile, return (the URL watcher calls `onPage`). Otherwise loop to step 2 in the same document. No change → end `nonext` for `click`, or `end` for `more`.
   - `null` on the run's first page with `mode === 'pages'`: try scroll mode. Scroll the last card into view, then scroll its nearest scrollable ancestor (or the window) to the bottom, and wait up to `wait` for the card count to grow. If it grows, set `mode = 'scroll'` and loop to step 2. Otherwise end `nonext`.
   - In scroll mode every step is that scroll, ending `end` when nothing grows.
- **Continue** (`from: 'continue'`). With a number in the address: set `catchUp = { lastPage, added: [] }` and go to `withPage(href, 1)` (or start the loop here when already on page 1). Without one: `skip = 1` and `location.assign(lastUrl)`. In scroll mode: `skip = lastPage - 1` loads, each only waiting for growth.
- Any `chrome.*` call that throws (extension reloaded while the page stayed open) ends quietly. No retries.

- [ ] **Step 1: Write `test/fixtures/paging.html`**, the same scaffold and scripts as `catalog.html`. `?kind=empty`: page `p=1` has 12 cards and a Next link to `p=2`, and `p=2` has none. `?kind=blocked`: `p=2` has title and text "Retry later". `?kind=script`: a `<button class="next">Next</button>` that redraws `#grid` with the next 12 series in place (no URL change), and is disabled after page 3.

- [ ] **Step 2: Write `test/autopage.html`** (scripted, failing): a 1000×700 visible same-origin iframe. It logs each load's `location.search`, polls with `until(fn, ms)`, and reports `window.TEST_RESULT` like the other pages. Before each scenario it writes the tracker `{ id:'t1', host: location.host, pathPattern:'/test/fixtures/*', name:'Fixtures', card:'#grid > article.series-card', fields:[{ name:'Title', sel:'a.title', attr:'text', key:true }], collecting:true, created:1 }`, clears items, runs and session state, and calls `start('t1', n, { pace:[30,60], wait:1500 })` through `iframe.contentWindow.__PS.autopage`. Scenarios and expectations:
  - Turn 3 from `catalog.html?pg=1` → visits `?pg=1,2,3`, then `status()` = `{ running:false, reason:'done', pages:3, added:36 }`, `runs.t1[key].lastPage === 3`.
  - Turn 10 from `?pg=1` → stops on `?pg=4` with reason `nonext`, `pages:4`.
  - Continue: Turn 2, then load `?pg=1`, delete 5 page-2 items from `psshim:ps:items:t1` (drop the entries, not `removed` markers), Continue with 2 → visits `?pg=1` (catch-up, 0 new) → `?pg=3` → `?pg=4`, then `done`. Second variant: delete 5 page-1 items first, and catch-up visits `?pg=1` (5 new) → `?pg=2` (0 new) → `?pg=3`.
  - Stop during the pause (pace `[1500,1500]`): `stop()` 200 ms after `start` → no further load within 2 s, reason `stop` (Review Focus 3).
  - Leave mid-run: while on `?pg=2`, set the iframe to `series.html?id=100` → reason `left`. Then load `?pg=2` again → no run resumes (Review Focus 4).
  - Scroll: `infinite.html`, Turn 3 → card count 24, `done`. Turn 10 → reason `end` once the list is exhausted.
  - `paging.html?kind=empty` → `nocards` at page 2. `?kind=blocked` → `blocked`. `?kind=script`, Turn 5 → 3 pages, then `nonext`.
  - Paused tracker (`collecting:false`), then start → the recipe is collecting again and the run turns pages (Review Focus 5, second half).

- [ ] **Step 3: Run** `http://localhost:8766/test/autopage.html` → fails (`PS.autopage` undefined).
- [ ] **Step 4: Implement** the background and harness changes, `autopage.js` and the `main.js` hook.
- [ ] **Step 5: Run** `autopage.html`, `unit.html` and `sites.html` → `fails === 0` on each.
- [ ] **Step 6: Commit** `feat: turn pages for you (run engine)`.

---

### Task 4: Panel controls, status line, docs

**Files:**
- Modify: `content/panel.js`, `README.md` (promise in Limits + a short "Turn pages" usage section after Quick start), `CHANGELOG.md`, `guide/content.js` (a short "Turn pages" section after the list sections), `test/autopage.html` (panel checks)

**Interfaces:**
- Consumes: `PS.autopage.*` (Task 3).
- Produces: `PS.panel.runChanged()` (re-renders `.live` and the pill). `hide()` calls `PS.autopage.stop('closed')` when a run is going, and `switchTracker()` calls `stop('tracker')`.

**What to build:**
- In `.bar`, after On page: `<button class="tb" data-act="pop" data-v="turn">` with a new `turn` icon (two pages with an arrow, the same stroke style as `eye`) and the label `Turn pages`. When `!PS.app.matches(r)` it is `disabled`, with title `This tracker doesn't collect on this page`.
- Popover `data-pop="turn"`, using the existing `.pop` pattern:
  - a number box (`type=number min=1 max=50`, value `ui.turnPages ?? 10`), the word "pages", and a primary `Start` button (`data-act="turnstart"`)
  - when `memory(r.id)` exists and `(pageOf(href) ?? 1) <= lastPage`: `Continue from page {lastPage + 1}` (primary, `data-act="turncont"`), and `Start` relabelled `Start here instead`
  - a link button `Point at the Next link…` (`data-act="picknext"`, wired in Task 5; hidden until then)
- `.live` while running: `▶ Turning pages · {done} of {total} · +{added} new`, with catch-up showing `Catching up` in place of `{done} of {total}`, and a `.btn sm` Stop (`data-act="turnstop"`). It replaces the Collecting dot line until the run ends. When ended, show the line from Global Constraints. Any later `data-act` click calls `PS.autopage.dismiss()` first. On `nonext` the ended line adds `Point at the Next link` (Task 5).
- The pill shows `{done}/{total}` while running.

- [ ] **Step 1: Failing scripted checks** in `test/autopage.html` (in the iframe, open the panel with `psToggle()`, and read its shadow root with `document.querySelector('ps-panel').shadowRoot`):
  - With the tracker's pathPattern set to `/test/fixtures/catalog.html`: on `catalog.html?pg=1` the turn button is enabled, and on `paging.html?kind=empty` it is disabled with the title above (Review Focus 5).
  - Start with 2 via the popover: `.live` text matches `/Turning pages · 1 of 2/`, then `/^Done · 2 pages · \+24 new/`. Clicking Filter clears it.
  - Closing the panel mid-run → `status().reason === 'closed'`.
- [ ] **Step 2: Run** → fails. **Step 3: Implement.** **Step 4: Run** all three test pages → `fails === 0`.
- [ ] **Step 5: Look at it.** In `catalog.html` at a 320 px dock and at the floating default, light and dark: the bar wraps without horizontal overflow, the popover fits, and the status line plus Stop stay on one or two lines. Take a screenshot.
- [ ] **Step 6: Docs.** README: the promise sentence (Global Constraints), and a short usage section covering N, the 4–8 s pace, Continue and catch-up, and when it stops. Guide: the same in two or three short paragraphs. CHANGELOG `### Added`: one line, e.g. "Turn pages: set a number of pages and Page Sieve turns them for you, a few seconds apart, and can continue where it stopped last time."
- [ ] **Step 7: Commit** `feat: turn pages control and status in the panel`.

---

### Task 5: Point at the Next link

**Files:**
- Modify: `content/selectors.js` (`pageSelector`), `content/picker.js` (mode `next`), `content/panel.js` (`picknext`), `test/unit.html`, `test/autopage.html`

**Interfaces:**
- Produces `PS.sel.pageSelector(el): string`: a selector built from `sig()` steps, starting at the nearest ancestor with a `uniqueId` (or `body`), with **no `:nth-of-type`** (pager positions shift between pages). Take the shortest one whose `querySelectorAll` includes `el`.
- Picker mode `'next'`: no scope, the highlight follows the exact element (like `'field'`), and the label shows `describe(el)` and its text. The hint is `Click the Next link or button`.
- The panel's `picknext`: `PS.picker.start({ mode:'next', … onPick(el) })` → `saveRecipe({ ...r, next: { sel: PS.sel.pageSelector(a), text: PS.values.clean(PS.extract.textOf(a)) } })`, where `a = el.closest('a, button') || el`, then toast `Next link saved`. `findNext` already prefers `recipe.next` (Task 1).

- [ ] **Step 1: Failing tests.** Unit: on a `<nav id="pgr"><a class="pg">1</a><a class="pg">2</a><a class="pg nx">Onward</a></nav>` snippet, `pageSelector(nx)` contains no `nth-of-type`, and `findNext(document, { sel, text:'Onward' })` returns that link. Scripted: on `paging.html?kind=script` with the Next button's text changed to `Onward` and its class removed (a `&label=Onward` query option in the fixture), a run stops with `nonext`. After setting `recipe.next` the way the panel does, it turns 3 pages.
- [ ] **Step 2: Run** → fails. **Step 3: Implement**, and show the `picknext` buttons from Task 4. **Step 4: Run** all three test pages → `fails === 0`.
- [ ] **Step 5: Docs.** One sentence in the README and guide sections from Task 4 about pointing at the Next link when it isn't found.
- [ ] **Step 6: Commit** `feat: point at the Next link when it isn't found`.

---

### After the last task

- [ ] Load the folder unpacked in Chrome and check what the harness can't: session storage access from the content script (`setAccessLevel`), the tab id, and a real AO3 search with Turn 3 (pages about 4–8 s apart, then `Done · 3 pages`). The owner does this check, or a session with Claude in Chrome.
