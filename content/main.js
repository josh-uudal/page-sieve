// Bootstrap: load this site's trackers, collect cards from the current page, keep collecting as the
// page changes (infinite scroll, client-side navigation), and wire up the toolbar toggle.
(function (PS) {
  if (PS.booted) return;
  PS.booted = true;

  const host = location.host;
  const app = (PS.app = {
    agreed: false, // until the user agrees to the notice, no tracker is loaded and no page is read
    recipes: [], // trackers for this host
    others: [], // trackers for other hosts: only listed in the panel, never collected here
    pageStats: {}, // recipeId -> { cards, added } for the current URL
    docAdded: {}, // recipeId -> items added while this page has been open, across address changes (autopage.js)
    pageKeys: new Set(), // recipeId|itemKey seen on the current URL
    matches: r => r.host === host && PS.sel.compilePattern(r.pathPattern).test(location.pathname),
    refresh,
  });

  let observer = null;
  let timer = 0;
  let collecting = false;
  let again = false;

  async function collect() {
    if (collecting) {
      again = true;
      return;
    }
    collecting = true;
    let changed = false;
    try {
      for (const r of app.recipes) {
        if (!r.collecting || !app.matches(r)) continue;
        const cards = PS.sel.findCards(r.card);
        const items = PS.pageFilter.read(() => cards.map(c => PS.extract.item(c, r)).filter(Boolean));
        const res = await PS.store.upsertItems(r.id, items);
        // Keys and counts change together: a key on the list means its card is counted (autopage.js waits on this).
        for (const it of items) app.pageKeys.add(r.id + '|' + it.key);
        const prev = app.pageStats[r.id];
        if (res.added || res.changed || !prev || prev.cards !== cards.length) changed = true;
        app.pageStats[r.id] = { cards: cards.length, added: (prev ? prev.added : 0) + res.added };
        app.docAdded[r.id] = (app.docAdded[r.id] || 0) + res.added;
      }
    } finally {
      collecting = false;
    }
    // Nothing new: the site may still have re-drawn its cards, so only mark them again.
    if (changed) PS.panel.update();
    else PS.panel.refilter();
    if (again) {
      again = false;
      collect();
    }
  }

  // At most one run per 600 ms. Not a debounce: on pages that never stop changing (tickers, ads,
  // carousels) a debounce never fires, and new cards would never be collected or filtered.
  function soon() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = 0;
      collect();
    }, 600);
  }

  function watch() {
    // Also while collecting is paused: the panel still hides/dims cards that load later.
    const active = app.recipes.some(r => app.matches(r));
    if (active && !observer && document.body) {
      // Our own UI lives on <html>, outside <body>, so it never triggers this.
      observer = new MutationObserver(soon);
      observer.observe(document.body, { childList: true, subtree: true });
    } else if (!active && observer) {
      observer.disconnect();
      observer = null;
    }
  }

  // The site loaded more data: rows may now have values for their page data fields.
  PS.data.onRecords(() => {
    if (app.recipes.some(r => app.matches(r) && r.fields.some(PS.extract.isData))) soon();
    PS.panel.dataChanged();
  });

  async function refresh() {
    if (!app.agreed) return;
    const all = Object.values(await PS.store.getRecipes()).sort((a, b) => (a.created || 0) - (b.created || 0));
    app.recipes = all.filter(r => r.host === host);
    app.others = all.filter(r => r.host !== host);
    await collect();
    watch();
  }

  // Client-side navigation (SPA sites) doesn't reload the content script; notice URL changes instead.
  let lastUrl = location.href;
  const tick = setInterval(() => {
    // chrome.runtime.id goes away when the extension is reloaded or removed: this copy is cut off for good.
    if (!chrome.runtime?.id) {
      clearInterval(tick);
      observer?.disconnect();
      PS.panel.teardown();
      return;
    }
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    app.pageStats = {};
    app.pageKeys = new Set();
    refresh().then(() => {
      PS.panel.reload();
      // A turning-pages run carries on here, or ends. A site without trackers never has one going here
      // (one that was left is ended back on a tracked page), so it isn't asked.
      if (app.recipes.length) PS.autopage.onPage();
    });
  }, 1000);

  PS.store.onChange(changes => {
    // Agreed, here or in another tab: carry on as on a fresh page.
    if (changes[PS.store.CONSENT]?.newValue && !app.agreed) {
      app.agreed = true;
      start();
      return;
    }
    if (changes[PS.store.THEME]) PS.panel.setTheme(changes[PS.store.THEME].newValue);
    if (changes[PS.store.RECIPES]) {
      refresh().then(() => PS.panel.reload());
      return;
    }
    if (Object.keys(changes).some(k => k.startsWith(PS.store.itemsKey('')))) PS.panel.update();
  });

  chrome.runtime.onMessage.addListener(msg => {
    if (msg && msg.type === 'ps:toggle') ready.then(() => PS.panel.toggle());
  });

  async function start() {
    await refresh();
    if (app.recipes.length) await PS.autopage.onPage();
    const ui = await PS.store.getUI();
    // A run that carries on here is always shown, even if the panel was closed in another tab on this site.
    const run = PS.autopage.status();
    if (PS.panel.isOpen() || (ui.open && ui.open[host]) || (run && run.running)) PS.panel.show();
  }
  const ready = PS.store.agreed().then(yes => (app.agreed = yes));
  ready.then(start);
})(window.__PS);
