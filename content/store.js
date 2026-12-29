// chrome.storage.local wrapper.
//   ps:recipes        { [id]: { id, host, pathPattern, name, card, fields: [{ name, sel, attr } | { name, formula } | { name, data }], join, collecting, next?: { sel, text } } }
//                     (next = the "next page" button the user picked, for turning pages)
//   ps:runs           { [trackerId]: { [searchKey]: { lastUrl, lastPage, at } } }  (where each search stopped)
//   ps:items:<id>     { [key]: { key, url, values: { [field]: { text } | { src } }, sourcePage, firstSeen, seenAt } }
//                     (insertion order = discovery order; seenAt = when these values were captured, so
//                     "3 days ago" is measured from then)
//                     removed items stay as { key, removed: true }; "Clear list" wipes those too
//   ps:ui             { open: {host: bool}, active: {host: id}, pos, size, collapsed, turnPages, colWidths: {trackerId: {column: px}} }
//   ps:theme          { theme, mode }: the look picked in the View menu; the guide shares it, whatever its prefix
//   ps:consent        { at }: the user clicked Agree on the notice (panel.js). Nothing is read or collected before that
//   ps:run:<tabId>    in chrome.storage.session: that tab's turning-pages run (content/autopage.js)
//   Keys start with "ps:" — or with window.__PS_STORE_PREFIX when a page sets it before this script
//   (the guide's playground uses "ps-guide:", so it never touches the real trackers).
(function (PS) {
  const area = chrome.storage.local;
  const withPrefix = p => ({ RECIPES: p + 'recipes', UI: p + 'ui', RUNS: p + 'runs', itemsKey: id => p + 'items:' + id, runKey: tabId => p + 'run:' + tabId });
  // Only a "ps-…:" string counts: a website can't set our variables, but an element with that id
  // shows up as window.__PS_STORE_PREFIX (named access) and must not move the user's trackers.
  const prefixFrom = v => (typeof v === 'string' && /^ps-[a-z]+:$/.test(v) ? v : 'ps:');
  const { RECIPES, UI, RUNS, itemsKey, runKey } = withPrefix(prefixFrom(window.__PS_STORE_PREFIX));

  const THEME = 'ps:theme';
  const CONSENT = 'ps:consent'; // background.js reads this key too

  // Read-modify-write calls from this tab run one at a time.
  let queue = Promise.resolve();
  const serial = fn => (queue = queue.then(fn, fn));

  async function get(key, fallback) {
    const r = await area.get(key);
    return r[key] ?? fallback;
  }
  const set = (key, value) => area.set({ [key]: value });

  // Forget where this tracker's searches stopped (call inside a serial() step).
  async function dropRuns(id) {
    const runs = await get(RUNS, {});
    if (!(id in runs)) return;
    delete runs[id];
    await set(RUNS, runs);
  }

  const same = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});

  PS.store = {
    itemsKey,
    runKey, // chrome.storage.session key for a tab's turning-pages run (content/autopage.js)
    RECIPES,
    UI,
    RUNS,
    THEME,
    CONSENT,
    withPrefix,
    prefixFrom,

    // The guide's playground only reads its own sample catalog, so it doesn't ask.
    agreed: async () => RECIPES === 'ps-guide:recipes' || !!(await get(CONSENT)),
    agree: () => set(CONSENT, { at: Date.now() }),

    getRecipes: () => get(RECIPES, {}),

    saveRecipe: recipe =>
      serial(async () => {
        const all = await get(RECIPES, {});
        all[recipe.id] = recipe;
        await set(RECIPES, all);
      }),

    deleteRecipe: id =>
      serial(async () => {
        const all = await get(RECIPES, {});
        delete all[id];
        await set(RECIPES, all);
        await area.remove(itemsKey(id));
        await dropRuns(id);
      }),

    getItems: id => get(itemsKey(id), {}),

    // Adds new items and refreshes changed ones. Only writes when something changed, so
    // re-collecting the same page is free.
    upsertItems: (id, list) =>
      serial(async () => {
        const items = await get(itemsKey(id), {});
        const now = Date.now();
        let added = 0;
        let changed = 0;
        for (const it of list) {
          const old = items[it.key];
          if (old && old.removed) continue; // removed by the user — don't bring it back
          if (!old) {
            items[it.key] = { ...it, firstSeen: now, seenAt: now };
            added++;
          } else if (!same(old.values, { ...old.values, ...it.values }) || old.url !== it.url) {
            // Values missing from `it` (page data not loaded this time) keep what was saved.
            items[it.key] = { ...old, ...it, values: { ...old.values, ...it.values }, firstSeen: old.firstSeen, seenAt: now };
            changed++;
          }
        }
        if (added || changed) await set(itemsKey(id), items);
        return { added, changed };
      }),

    // Leaves a marker so the item isn't re-added the next time its page is visited.
    removeItem: (id, key) =>
      serial(async () => {
        const items = await get(itemsKey(id), {});
        items[key] = { key, removed: true };
        await set(itemsKey(id), items);
      }),

    clearItems: id =>
      serial(async () => {
        await set(itemsKey(id), {});
        await dropRuns(id);
      }),

    getRuns: () => get(RUNS, {}),

    // Remembers how far a search got, so the next run can pick up there.
    saveRun: (trackerId, searchKey, { lastUrl, lastPage }) =>
      serial(async () => {
        const runs = await get(RUNS, {});
        (runs[trackerId] = runs[trackerId] || {})[searchKey] = { lastUrl, lastPage, at: Date.now() };
        await set(RUNS, runs);
      }),

    getUI: () => get(UI, {}),

    setUI: patch =>
      serial(async () => {
        const ui = await get(UI, {});
        await set(UI, { ...ui, ...patch });
      }),

    getTheme: () => get(THEME, {}),

    setTheme: patch => serial(async () => set(THEME, { ...(await get(THEME, {})), ...patch })),

    onChange(cb) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local') cb(changes);
      });
    },
  };
})(window.__PS);
