// Turning pages for you: collect this page, wait a few seconds, go to the next page, and repeat N times.
// The run is kept for this tab in chrome.storage.session (<prefix>run:<tabId>), so it carries on across
// full page loads; main.js calls onPage() after each load and each client-side address change.
// A page load only continues a run that expects it (the address it was sent to, or the same search);
// any other load ends it as "left". An address change within the page (a pager or an endless list
// updating it) keeps a running run going while it stays on the same search.
// Some sites' Next address differs in more than the page number (?after=<cursor>, ?pageIndex=2): the run
// goes on there because it is the address the run followed (st.here = that page's search), while where the
// search stopped is still remembered under the search it started on (st.searchKey), in <prefix>runs (store.js).
(function (PS) {
  const P = PS.paging;
  const MAX = 50;
  const WAIT = 10000; // for cards on a page, and for a click, scroll or "Load more" to bring new ones
  const TICK = 250;
  const SKIP_MAX = 50; // Continue on a page without pages: at most this many loads are scrolled past

  let tabKey = null; // this tab's session key, once the background has said which tab this is
  let state = null; // this tab's run, as last loaded or saved
  let gen = 0; // bumped by stop/end and by each new loop, so an older loop and its waits give up
  let herePage = 0; // the page number to report if the run stops on this page
  let active = -1; // the generation of the loop running in this document
  let counted = 0; // PS.app.docAdded[tracker] when a page in this document was last counted
  // What the run is doing right now, for the panel's live line and countdown (not saved: each page starts
  // with "collect"): collect | check (catch-up) | wait | skip | open | more, the page it is about,
  // and for wait/skip when the wait ends.
  let step = null;
  function stepTo(what, page, ms) {
    step = { what, page, until: ms ? Date.now() + ms : 0 };
    changed();
  }

  const clamp = n => {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.min(MAX, Math.max(1, v)) : 10;
  };
  const noHash = url => String(url).split('#')[0];
  // The search the run is on now: the one it started on, or the one the address it last followed belongs to.
  const hereKey = st => st.here || st.searchKey;
  const onSearch = (st, href) => [st.searchKey, st.here].includes(P.searchKey(href));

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
    if (PS.practice) return null;
    const k = await sessionKey();
    const got = await chrome.storage.session.get(k);
    return got[k] || null;
  }
  // Saves this run (by default the current one); does nothing if another run (or none) took its place meanwhile.
  async function save(st = state) {
    if (PS.practice) return;
    const k = await sessionKey();
    if (st !== state) return;
    if (st) await chrome.storage.session.set({ [k]: st });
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
    step = null;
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
  // Pages turned and collected: 0 while still on the page the run started from (see start()).
  const doneOf = st => Math.max(0, st.done);
  const stats = r => PS.app.pageStats[r.id] || { cards: 0, added: 0 };
  // Items added while this document has been open: unlike pageStats, not reset when the address changes.
  const docAdded = r => (PS.app.docAdded && PS.app.docAdded[r.id]) || 0;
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

  const between = ([lo, hi]) => lo + Math.floor(Math.random() * (hi - lo + 1));
  // After collecting a page: 4-8 s (tests may set a shorter pace).
  const pauseOf = st => (st.pace ? between(st.pace) : P.pause());
  // Between loads scrolled past on Continue: 1-2 s (the test pace shortens this too).
  const gapOf = st => (st.pace ? between(st.pace) : between([1000, 2000]));

  // ---------- the run ----------

  async function end(reason, page) {
    gen++;
    wakeAll();
    step = null;
    if (!state || state.ended) return;
    state.ended = { reason, pages: doneOf(state), added: state.added, page: Math.max(1, page || herePage || state.pageNo) };
    state.expect = null;
    changed();
    try {
      await save();
    } catch {
      quit();
    }
  }

  // Follows an address, unless the run stopped or was replaced while its state was being saved.
  async function go(url, g, st) {
    stepTo('open', P.pageOf(url) ?? (st.mode === 'scroll' ? null : st.pageNo + 1));
    st.expect = url;
    st.turned++;
    await save(st);
    if (g !== gen || state !== st || st.ended) return;
    changed();
    location.assign(url);
  }

  // Works through the pages in this document, from step 2 of the brief: wait for cards, count, decide.
  // st is this loop's run: after every wait it checks that it is still the current, unfinished run.
  async function loop(g) {
    const st = state;
    active = g;
    const ok = () => g === gen && state === st && !st.ended;
    const elsewhere = () => P.searchKey(location.href) !== hereKey(st);
    for (;;) {
      const r = recipe();
      if (!r || elsewhere()) return end('left');
      const href = location.href;
      // Catch-up reads from page 1 on, and only page 1 can be an address without a page number.
      const pg = P.pageOf(href) ?? (st.catchUp ? 1 : null);
      herePage = st.mode === 'scroll' ? st.pageNo + 1 : pg ?? (st.skip > 0 ? st.pageNo : st.pageNo + 1);

      stepTo(st.catchUp ? 'check' : 'collect', herePage);
      await until(() => collected(r), st.wait, g);
      if (!ok()) return;
      const verdict = P.pageVerdict(stats(r).cards, document.title + ' ' + (document.body ? document.body.innerText : '').slice(0, 2000));
      if (verdict) return end(verdict);

      if (st.skip > 0) {
        // Continue: a page or load already counted last time. Not counted again, but not rushed either.
        const ms = st.skipLoads ? gapOf(st) : pauseOf(st);
        stepTo('skip', herePage, ms);
        await sleep(ms);
        if (!ok()) return;
        st.skip--;
        counted = docAdded(r);
      } else {
        const ms = pauseOf(st);
        // The last page still waits (the site sees the same pace), but nothing opens after it.
        stepTo('wait', st.catchUp || st.done + 1 < st.total ? herePage + 1 : null, ms);
        await sleep(ms);
        if (!ok()) return;
        const now = docAdded(r);
        const fresh = now - counted;
        counted = now;
        st.added += fresh;
        if (st.catchUp) st.catchUp.added.push(fresh);
        else {
          st.done++;
          st.pageNo = st.mode === 'scroll' ? st.pageNo + 1 : P.pageOf(href) ?? st.pageNo + 1;
          herePage = st.pageNo;
          if (!PS.practice) await PS.store.saveRun(st.tracker, st.searchKey, { lastUrl: href, lastPage: st.pageNo });
          if (!ok()) return;
        }
      }
      await save(st);
      if (!ok()) return;
      changed();

      if (st.catchUp && P.catchUpDone(st.catchUp.added, st.catchUp.lastPage)) {
        // Built from the address remembered last time: the page catch-up read may have no page number.
        const url = P.withPage(st.catchUp.url || href, st.catchUp.lastPage + 1);
        st.catchUp = null;
        return url ? go(url, g, st) : end('nonext');
      }
      if (st.done >= st.total) return end('done');
      if (elsewhere()) return end('left');

      const next = PS.practice ? { how: 'click', el: PS.practice.next }
        : st.mode === 'scroll' ? null : P.findNext(document, r.next, href);
      if (st.mode === 'scroll' || (!next && st.mode === 'pages' && st.turned === 0)) {
        st.expect = href; // in case scrolling makes the site load another address
        await save(st);
        if (!ok()) return;
        stepTo('more', st.pageNo + 1);
        const grew = await scrollMore(r, g);
        if (!ok()) return;
        st.expect = null;
        if (!grew) return end(st.mode === 'scroll' ? 'end' : 'nonext');
        st.mode = 'scroll';
        st.turned++;
        await save(st);
        if (!ok()) return;
        continue;
      }
      if (!next) return end('nonext');
      if (next.how === 'go') return go(next.url, g, st);

      // A button, or a link without an address: click it and watch the cards change in place.
      const before = cardsOf(r);
      const first = keyOf(before[0], r);
      st.expect = href; // in case the click loads another page
      st.turned++;
      await save(st);
      if (!ok()) return;
      stepTo(next.how === 'more' ? 'more' : 'open', st.pageNo + 1);
      next.el.click();
      const moved = await until(
        () => location.href !== href || (next.how === 'more' ? cardsOf(r).length > before.length : keyOf(cardsOf(r)[0], r) !== first),
        st.wait,
        g,
      );
      if (!ok()) return;
      st.expect = null;
      await save(st);
      if (!ok()) return;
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
      const g = ++gen;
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
        searchKey: P.searchKey(href), // the search where it started: where it stopped is remembered under this
        here: null, // the search of the address it last followed, when that differs (see the top)
        total,
        done: 0,
        added: 0,
        pageNo: (P.pageOf(href) ?? 1) - 1,
        catchUp: null,
        skip: 0,
        skipLoads: false, // the skipped pages are scrolls or "Load more" clicks (short gaps between them)
        mode: 'pages',
        expect: null,
        turned: 0, // pages turned so far (loads, clicks or scrolls); 0 = still on the run's first page
        pace,
        wait: Number.isFinite(opts.wait) ? opts.wait : WAIT,
        startedAt: Date.now(),
        ended: null,
      };

      const m = opts.from === 'continue' ? await memory(trackerId) : null;
      if (g !== gen) return;
      if (m && P.pageOf(m.lastUrl) !== null) {
        // Catch-up: read from page 1 while pages still bring new items, then jump past the last page.
        // The search has page numbers (the remembered address has one); an address without one is page 1.
        s.catchUp = { lastPage: m.lastPage, added: [], url: m.lastUrl };
        s.pageNo = m.lastPage;
        if ((P.pageOf(href) ?? 1) !== 1) {
          state = s;
          return go(P.withPage(m.lastUrl, 1), g, s);
        }
      } else if (m) {
        s.pageNo = m.lastPage;
        if (noHash(m.lastUrl) !== noHash(href)) {
          s.skip = 1; // the page it stopped on was counted last time
          state = s;
          return go(m.lastUrl, g, s);
        }
        // Here already: one page if it has pages, otherwise the first view and the loads counted last time.
        const nx = P.findNext(document, r.next, href);
        if (nx && nx.how !== 'more') s.skip = 1;
        else {
          s.skip = 1 + Math.min(Math.max(0, m.lastPage - 1), SKIP_MAX);
          s.skipLoads = true;
          s.pageNo = s.skip;
        }
      }

      // The page you start from is collected but isn't one of the N: N pages means N turns.
      if (!m) s.done = -1;
      state = s;
      await save(s);
      if (g !== gen || state !== s) return;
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
    return { running: true, done: doneOf(state), total: state.total, added: state.added, catchUp: !!state.catchUp,
      step, startedAt: state.startedAt };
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
    // The address changed under a loop running in this page: same search → it carries on by itself.
    if (active === gen && state && !state.ended) {
      if (P.searchKey(location.href) === hereKey(state) && recipe()) return;
      return end('left');
    }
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
        if (!onSearch(s, href)) {
          state = null;
          await save(null);
        }
        changed();
        return;
      }
      herePage = s.pageNo;
      const expected = s.expect && (href === s.expect || onSearch(s, href));
      if (!expected || !recipe()) return end('left');
      // The address it followed may count as another search (a cursor in it): the run goes on from there.
      const key = P.searchKey(href);
      s.here = key === s.searchKey ? null : key;
      s.expect = null;
      await save(s);
      if (g !== gen || state !== s) return;
      changed();
      run();
    } catch {
      quit();
    }
  }

  // Back/forward cache: a page put away mid-run must not carry on when it comes back. On return it
  // reads the run again (it has ended, or ends now as "left": nothing expected this page).
  addEventListener('pagehide', () => {
    gen++;
    wakeAll();
  });
  addEventListener('pageshow', e => {
    if (e.persisted) onPage();
  });

  PS.autopage = { start, stop, status, dismiss, memory, onPage };
})(window.__PS);
