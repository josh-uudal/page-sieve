// Turning pages for you: collect this page, wait a few seconds, go to the next page, and repeat for N pages.
// The run is kept for this tab in chrome.storage.session (<prefix>run:<tabId>), so it carries on across
// full page loads; main.js calls onPage() after each load and each client-side address change.
// A page load only continues a run that expects it (the address it was sent to, or the same search);
// any other load ends it as "left". Where each search stopped is remembered in <prefix>runs (store.js).
(function (PS) {
  const P = PS.paging;
  const MAX = 50;
  const WAIT = 10000; // for cards on a page, and for a click, scroll or "Load more" to bring new ones
  const TICK = 250;

  let tabKey = null; // this tab's session key, once the background has said which tab this is
  let state = null; // this tab's run, as last loaded or saved
  let gen = 0; // bumped by stop/end and by each new loop, so an older loop and its waits give up
  let herePage = 0; // the page number to report if the run stops on this page

  const clamp = n => {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.min(MAX, Math.max(1, v)) : 10;
  };
  const noHash = url => String(url).split('#')[0];

  // ---------- waiting (every wait ends at once when the run stops) ----------

  const sleepers = new Set();
  function sleep(ms) {
    return new Promise(resolve => {
      const done = () => {
        clearTimeout(t);
        sleepers.delete(done);
        resolve();
      };
      const t = setTimeout(done, ms);
      sleepers.add(done);
    });
  }
  const wakeAll = () => [...sleepers].forEach(done => done());

  // Polls fn() until it's true (-> true), the time is up or the loop was superseded (-> false).
  async function until(fn, ms, g) {
    const end = Date.now() + ms;
    for (;;) {
      if (g !== gen) return false;
      if (fn()) return true;
      if (Date.now() >= end) return false;
      await sleep(Math.min(TICK, Math.max(1, end - Date.now())));
    }
  }

  // ---------- storage ----------

  async function sessionKey() {
    if (tabKey) return tabKey;
    const id = await chrome.runtime.sendMessage({ type: 'ps:tab' });
    if (id == null) throw new Error('no tab id');
    return (tabKey = PS.store.runKey(id));
  }
  async function load() {
    const k = await sessionKey();
    const got = await chrome.storage.session.get(k);
    return got[k] || null;
  }
  async function save() {
    const k = await sessionKey();
    if (state) await chrome.storage.session.set({ [k]: state });
    else await chrome.storage.session.remove(k);
  }

  function changed() {
    try {
      PS.panel?.runChanged?.();
    } catch {}
  }

  // The extension was reloaded while this page stayed open (or there's no tab): stop without a trace.
  function quit() {
    gen++;
    wakeAll();
    if (state) {
      state = null;
      changed();
    }
  }

  // ---------- the page ----------

  const recipe = () => {
    const r = state && (PS.app.recipes || []).find(x => x.id === state.tracker);
    return r && PS.app.matches(r) ? r : null;
  };
  const stats = r => PS.app.pageStats[r.id] || { cards: 0, added: 0 };
  const cardsOf = r => PS.sel.findCards(r.card);
  const keyOf = (card, r) => {
    const it = card && PS.pageFilter.read(() => PS.extract.item(card, r));
    return it ? it.key : null;
  };

  // The cards on the page now have all been collected (main.js records their keys with the counts).
  function collected(r) {
    if (!stats(r).cards) return false;
    const keys = PS.pageFilter.read(() => cardsOf(r).map(c => PS.extract.item(c, r)).filter(Boolean).map(it => it.key));
    return keys.every(k => PS.app.pageKeys.has(r.id + '|' + k));
  }

  function scroller(el) {
    for (let p = el && el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  }

  // One "page" on a site without pages: scroll to the bottom and wait for more cards.
  async function scrollMore(r, g) {
    const cards = cardsOf(r);
    const last = cards[cards.length - 1];
    if (last) last.scrollIntoView({ block: 'end' });
    const box = scroller(last);
    if (box) box.scrollTop = box.scrollHeight;
    else window.scrollTo(0, document.documentElement.scrollHeight);
    return until(() => cardsOf(r).length > cards.length, state.wait, g);
  }

  // ---------- the run ----------

  async function end(reason, page) {
    gen++;
    wakeAll();
    if (!state || state.ended) return;
    state.ended = { reason, pages: state.done, added: state.added, page: Math.max(1, page || herePage || state.pageNo) };
    state.expect = null;
    changed();
    try {
      await save();
    } catch {
      quit();
    }
  }

  async function go(url) {
    state.expect = url;
    state.turned++;
    await save();
    changed();
    location.assign(url);
  }

  // Works through the pages in this document, from step 2 of the brief: wait for cards, count, decide.
  async function loop(g) {
    const live = () => g === gen && state && !state.ended;
    let base = 0; // pageStats.added at the previous step in this document
    for (;;) {
      const r = recipe();
      if (!r) return end('left');
      const href = location.href;
      herePage = P.pageOf(href) ?? (state.skip > 0 ? state.pageNo : state.pageNo + 1);

      await until(() => collected(r), state.wait, g);
      if (!live()) return;
      const verdict = P.pageVerdict(stats(r).cards, document.title + ' ' + (document.body ? document.body.innerText : '').slice(0, 2000));
      if (verdict) return end(verdict);

      if (state.skip > 0) {
        // Continue: a page already counted last time.
        state.skip--;
        base = stats(r).added;
      } else {
        const [lo, hi] = state.pace || [];
        await sleep(state.pace ? lo + Math.floor(Math.random() * (hi - lo + 1)) : P.pause());
        if (!live()) return;
        const now = stats(r).added;
        const fresh = now - base;
        base = now;
        state.added += fresh;
        if (state.catchUp) state.catchUp.added.push(fresh);
        else {
          state.done++;
          state.pageNo = P.pageOf(href) ?? state.pageNo + 1;
          herePage = state.pageNo;
          await PS.store.saveRun(state.tracker, state.searchKey, { lastUrl: href, lastPage: state.pageNo });
        }
      }
      await save();
      changed();

      if (state.catchUp && P.catchUpDone(state.catchUp.added, state.catchUp.lastPage)) {
        const url = P.withPage(href, state.catchUp.lastPage + 1);
        state.catchUp = null;
        return url ? go(url) : end('nonext');
      }
      if (state.done >= state.total) return end('done');

      const next = state.mode === 'scroll' ? null : P.findNext(document, r.next, href);
      if (state.mode === 'scroll' || (!next && state.mode === 'pages' && state.turned === 0)) {
        const grew = await scrollMore(r, g);
        if (!live()) return;
        if (!grew) return end(state.mode === 'scroll' ? 'end' : 'nonext');
        state.mode = 'scroll';
        state.turned++;
        await save();
        continue;
      }
      if (!next) return end('nonext');
      if (next.how === 'go') return go(next.url);

      // A button, or a link without an address: click it and watch the cards change in place.
      const before = cardsOf(r);
      const first = keyOf(before[0], r);
      state.expect = href; // a click may change the address, as client-side pagers do
      state.turned++;
      await save();
      next.el.click();
      const moved = await until(
        () => location.href !== href || (next.how === 'more' ? cardsOf(r).length > before.length : keyOf(cardsOf(r)[0], r) !== first),
        state.wait,
        g,
      );
      if (!live() || location.href !== href) return; // the address changed: main.js calls onPage()
      state.expect = null;
      await save();
      if (!moved) return end(next.how === 'more' ? 'end' : 'nonext');
    }
  }

  function run() {
    const g = ++gen;
    wakeAll();
    loop(g).catch(quit);
  }

  // ---------- API ----------

  async function start(trackerId, n, opts = {}) {
    try {
      gen++;
      wakeAll();
      const total = clamp(n);
      const find = () => (PS.app.recipes || []).find(x => x.id === trackerId);
      let r = find();
      if (!r || !PS.app.matches(r)) return;
      await PS.store.setUI({ turnPages: total });
      if (!r.collecting) {
        await PS.store.saveRecipe({ ...r, collecting: true });
        await PS.app.refresh();
        r = find();
        if (!r) return;
      }

      const href = location.href;
      const pace = Array.isArray(opts.pace) && opts.pace.length === 2 && opts.pace.every(Number.isFinite) ? [...opts.pace] : null;
      const s = {
        tracker: trackerId,
        searchKey: P.searchKey(href),
        total,
        done: 0,
        added: 0,
        pageNo: (P.pageOf(href) ?? 1) - 1,
        catchUp: null,
        skip: 0,
        mode: 'pages',
        expect: null,
        turned: 0, // pages turned so far (loads, clicks or scrolls); 0 = still on the run's first page
        pace,
        wait: Number.isFinite(opts.wait) ? opts.wait : WAIT,
        startedAt: Date.now(),
        ended: null,
      };

      const m = opts.from === 'continue' ? await memory(trackerId) : null;
      if (m && P.pageOf(href) !== null) {
        // Catch-up: read from page 1 while pages still bring new items, then jump past the last page.
        s.catchUp = { lastPage: m.lastPage, added: [] };
        s.pageNo = m.lastPage;
        if (P.pageOf(href) !== 1) {
          state = s;
          return go(P.withPage(href, 1));
        }
      } else if (m) {
        s.pageNo = m.lastPage;
        if (noHash(m.lastUrl) !== noHash(href)) {
          s.skip = 1; // the page it stopped on was counted last time
          state = s;
          return go(m.lastUrl);
        }
        // Here already: one page if it has pages, otherwise all the loads counted last time.
        const nx = P.findNext(document, r.next, href);
        s.skip = nx && nx.how !== 'more' ? 1 : m.lastPage;
      }

      state = s;
      await save();
      changed();
      run();
    } catch {
      quit();
    }
  }

  async function stop(reason = 'stop') {
    gen++;
    wakeAll();
    if (state && !state.ended) await end(reason);
  }

  function status() {
    if (!state) return null;
    if (state.ended) return { running: false, ...state.ended };
    return { running: true, done: state.done, total: state.total, added: state.added, catchUp: !!state.catchUp };
  }

  function dismiss() {
    if (!state || !state.ended) return;
    state = null;
    changed();
    save().catch(() => {});
  }

  async function memory(trackerId) {
    try {
      const runs = await PS.store.getRuns();
      return (runs[trackerId] || {})[P.searchKey(location.href)] || null;
    } catch {
      return null;
    }
  }

  async function onPage() {
    const g = ++gen;
    wakeAll();
    try {
      const s = await load();
      if (g !== gen) return;
      state = s;
      if (!s) return;
      const href = location.href;
      if (s.ended) {
        // The note about how the last run ended stays on its search only.
        if (P.searchKey(href) !== s.searchKey) {
          state = null;
          await save();
        }
        changed();
        return;
      }
      herePage = s.pageNo;
      const expected = s.expect && (href === s.expect || P.searchKey(href) === s.searchKey);
      if (!expected || !recipe()) return end('left');
      s.expect = null;
      await save();
      changed();
      run();
    } catch {
      quit();
    }
  }

  PS.autopage = { start, stop, status, dismiss, memory, onPage };
})(window.__PS);
